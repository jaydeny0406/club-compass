"use server";
// Starts an import and reads the document, a few clubs at a time. The import page calls
// continueImportAction() again and again until every club has been read, so closing the page only
// pauses the import. Only administrators get past requireArea(), and the database checks it again.
import { refresh } from "next/cache";
import { z } from "zod";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea, type SchoolContext } from "@/lib/auth/session";
import { checkReading, type CheckedReading } from "@/lib/import/check-reading";
import { storableText } from "@/lib/import/clean-text";
import { planClubs, textOfRanges, type LineRange } from "@/lib/import/outline";
import { leaveExisting, placeClub } from "@/lib/import/place-club";
import { redact } from "@/lib/import/redact";
import { MAX_TEXT_LENGTH, type FileKind, type ImportNotice, type ImportTeacher, type LeftOut, type SchoolFacts } from "@/lib/import/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import type { Database } from "@/types/database";
import { aiReader, checkAiConnection } from "./ai-reader";
import { isPracticeText } from "./practice-marker";
import { practiceReader } from "./practice-reader";
import { loadDomains, loadSchoolFacts, loadSiteActivities, toJson } from "./queries";
import { addUsage, NO_USAGE, ReaderProblem, toUsage, type DirectoryReader, type Usage } from "./reader";
import { practiceModeEnabled } from "./settings";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type School = SchoolContext["school"];
type Item = Database["public"]["Tables"]["directory_import_items"]["Row"];

/** Read at the same time. One answer takes up to a minute or so. */
const BATCH = 6;
/** Far more than a school has: stops a list of something else from running up a bill. */
const MAX_CLUBS = 300;
/** A club that stopped halfway this often is left to the administrator. */
const MAX_UNFINISHED = 3;
const SHORTEST_DOCUMENT = 40;
const GONE = "This import isn't here any more. Go back to the list of imports.";

// ------------------------------------------------------------------------------------------------
// Start
// ------------------------------------------------------------------------------------------------
export type StartInput = { fileName: string; fileKind: FileKind; text: string; aiAllowed: boolean };
export type StartResult = { ok: true; importId: string } | { ok: false; message: string };

const startSchema = z.object({
  fileName: z.string().trim().min(1).max(1000),
  fileKind: z.enum(["PDF", "WORD", "SPREADSHEET", "TEXT"]),
  text: z.string(),
  aiAllowed: z.boolean(),
});

export async function startImportAction(schoolSlug: string, input: StartInput): Promise<StartResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That document couldn't be sent. Please choose it again." };

  // The browser already took out student emails. Doing it here too means it can't be skipped.
  const text = redact(storableText(parsed.data.text), await loadDomains(school.id)).text.trim();
  if (text.length < SHORTEST_DOCUMENT) return { ok: false, message: "There isn't enough text in this document to read." };
  if (text.length > MAX_TEXT_LENGTH) return { ok: false, message: "This document is too long to read at once. Split it into two files and import them one after the other." };

  const isPractice = practiceModeEnabled && isPracticeText(text);
  if (!isPractice) {
    if (!parsed.data.aiAllowed) return { ok: false, message: "Tick the box to confirm that your school allows this document to be read by the AI service." };
    const ai = await checkAiConnection();
    if (!ai.connected) return { ok: false, message: ai.message };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("directory_imports")
    .insert({
      school_id: school.id,
      file_name: storableText(parsed.data.fileName.slice(0, 200)).trim() || "Document",
      file_kind: parsed.data.fileKind,
      reader: isPractice ? "PRACTICE" : "AI",
      ai_allowed_at: isPractice ? null : new Date().toISOString(),
      source_text: text,
    })
    .select("id")
    .single();
  if (error) return { ok: false, message: describeDatabaseError(error) };
  return { ok: true, importId: data.id };
}

// ------------------------------------------------------------------------------------------------
// Read
// ------------------------------------------------------------------------------------------------
export type ImportProgress = {
  /** "go-on": call again. "wait": call again in a moment. "paused": a person has to do something. */
  state: "go-on" | "wait" | "paused" | "finished";
  read?: number;
  total?: number;
  message?: string;
};

const paused = (message: string): ImportProgress => ({ state: "paused", message });

/** Does the next piece of work: finds the clubs, or reads the next few. */
export async function continueImportAction(schoolSlug: string, importId: string): Promise<ImportProgress> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(importId)) return paused(GONE);
  const supabase = await createSupabaseServerClient();
  const { data: job, error } = await supabase
    .from("directory_imports")
    .select("id, status, reader, source_text, usage")
    .eq("school_id", school.id)
    .eq("id", importId)
    .maybeSingle();
  if (error) return paused(describeDatabaseError(error));
  if (!job) return paused(GONE);
  if (job.status === "CHECKING" || job.status === "DONE" || !job.source_text) return { state: "finished" };

  const work: Work = {
    supabase,
    school,
    importId,
    lines: job.source_text.split("\n"),
    reader: job.reader === "PRACTICE" ? practiceReader : aiReader,
    usage: toUsage(job.usage),
  };
  return job.status === "FINDING" ? findClubs(work) : readClubs(work);
}

type Work = { supabase: Supabase; school: School; importId: string; lines: string[]; reader: DirectoryReader; usage: Usage };

async function findClubs({ supabase, school, importId, lines, reader, usage }: Work): Promise<ImportProgress> {
  // Another tab, or a try that stopped halfway, may have saved the list already.
  const { count, error } = await supabase.from("directory_import_items").select("id", { count: "exact", head: true }).eq("import_id", importId);
  if (error) return paused(describeDatabaseError(error));

  if (!count) {
    let found: Awaited<ReturnType<DirectoryReader["outline"]>>;
    try {
      found = await reader.outline(lines);
    } catch (e) {
      if (!(e instanceof ReaderProblem)) throw e;
      return e.scope === "busy" ? { state: "wait", message: e.message } : paused(e.message);
    }
    const { clubs, leftOut } = planClubs(found.outline, lines);
    const tooMany: LeftOut[] = clubs.slice(MAX_CLUBS).map(({ name }) => ({ name, reason: "NOT_READ" }));
    const { error: notSaved } = await supabase
      .from("directory_imports")
      .update({ left_out: toJson([...leftOut, ...tooMany]), usage: toJson(addUsage(usage, found.usage)) })
      .eq("id", importId);
    if (notSaved) return paused(describeDatabaseError(notSaved));
    if (clubs.length > 0) {
      const { error: notAdded } = await supabase.from("directory_import_items").insert(
        clubs.slice(0, MAX_CLUBS).map(({ name, ranges }, position) => ({
          import_id: importId,
          school_id: school.id,
          position,
          name: storableText(name),
          line_ranges: toJson(ranges),
        })),
      );
      // 23505: another tab just saved the same list.
      if (notAdded && notAdded.code !== "23505") return paused(describeDatabaseError(notAdded));
    }
  }

  const { error: stuck } = await supabase.from("directory_imports").update({ status: "READING" }).eq("id", importId).eq("status", "FINDING");
  return stuck ? paused(describeDatabaseError(stuck)) : countClubs(supabase, importId);
}

/** How far the import is. Moves on to checking once every club has been read. */
async function countClubs(supabase: Supabase, importId: string): Promise<ImportProgress> {
  const { data, error } = await supabase.from("directory_import_items").select("status").eq("import_id", importId);
  if (error) return paused(describeDatabaseError(error));
  const left = data.filter((i) => i.status === "WAITING" || i.status === "READING").length;
  if (left > 0) return { state: "go-on", read: data.length - left, total: data.length };
  const { error: stuck } = await supabase.from("directory_imports").update({ status: "CHECKING" }).eq("id", importId).eq("status", "READING");
  return stuck ? paused(describeDatabaseError(stuck)) : { state: "finished", read: data.length, total: data.length };
}

type Outcome = { item: Item; usage: Usage; checked?: CheckedReading; problem?: ReaderProblem };

async function readClubs(work: Work): Promise<ImportProgress> {
  const { supabase, school, importId } = work;
  const facts = await loadSchoolFacts(school);
  const { data: items, error } = await supabase.rpc("claim_import_items", { p_import_id: importId, p_limit: BATCH });
  if (error) return paused(describeDatabaseError(error));
  if (items.length === 0) {
    const progress = await countClubs(supabase, importId);
    return progress.state === "go-on" ? { ...progress, state: "wait", message: "The last clubs are being read in another tab. This can take a few minutes." } : progress;
  }

  const outcomes = await Promise.all(items.map((item) => readClub(work, item, facts)));

  // Saved one after another, so two clubs in the document can't end up on the same page.
  const [site, taken] = await Promise.all([loadSiteActivities(school.id), loadTakenPages(supabase, importId)]);
  for (const { item, checked, problem } of outcomes) {
    if (problem && problem.scope !== "club") {
      await supabase.from("directory_import_items").update({ status: "WAITING" }).eq("id", item.id);
      continue;
    }
    let message = problem?.message ?? null;
    if (checked) {
      const placed = placeClub(checked, site, taken);
      message = await saveClub(supabase, item.id, placed);
      if (!message && placed.activityId) taken.add(placed.activityId);
    }
    if (message) await supabase.from("directory_import_items").update({ status: "FAILED", answers: null, problem: message.slice(0, 500) }).eq("id", item.id);
  }
  const usage = outcomes.reduce((sum, o) => addUsage(sum, o.usage), work.usage);
  await supabase.from("directory_imports").update({ usage: toJson(usage) }).eq("id", importId);

  const progress = await countClubs(supabase, importId);
  const service = outcomes.find((o) => o.problem?.scope === "service")?.problem;
  if (service) return { ...progress, state: "paused", message: service.message };
  const busy = outcomes.find((o) => o.problem?.scope === "busy")?.problem;
  return busy ? { ...progress, state: "wait", message: busy.message } : progress;
}

async function readClub({ lines, reader }: Work, item: Item, facts: SchoolFacts): Promise<Outcome> {
  if (item.attempts > MAX_UNFINISHED) {
    return { item, usage: NO_USAGE, problem: new ReaderProblem("Reading this club stopped halfway several times. Try again later, or add it by hand.", "club") };
  }
  const text = textOfRanges(lines, item.line_ranges as LineRange[]);
  try {
    const { reading, usage } = await reader.readClub({ name: item.name, text });
    return { item, usage, checked: checkReading(reading, text, item.name, facts) };
  } catch (error) {
    if (error instanceof ReaderProblem) return { item, usage: NO_USAGE, problem: error };
    console.error("Directory import: checking a club failed", error instanceof Error ? error.name : "unknown error");
    return { item, usage: NO_USAGE, problem: new ReaderProblem("Something went wrong with this club. Try again, or add it by hand.", "club") };
  }
}

/** Pages on the site that other clubs in this document were matched with. */
async function loadTakenPages(supabase: Supabase, importId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from("directory_import_items").select("activity_id").eq("import_id", importId).neq("mode", "NEW").neq("status", "SKIPPED");
  if (error) throw new Error(error.message);
  return new Set(data.map((i) => i.activity_id).filter((id): id is string => id !== null));
}

/** Keeps the answers and makes the hidden draft, or points at the page that is already there. */
async function saveClub(supabase: Supabase, itemId: string, club: CheckedReading & { activityId: string | null }): Promise<string | null> {
  const { error } = await supabase
    .from("directory_import_items")
    .update({ name: storableText(club.answers.name), answers: toJson(club.answers), teachers: toJson(club.teachers), notices: toJson(club.notices) })
    .eq("id", itemId);
  if (error) return describeDatabaseError(error);
  const { error: notPlaced } = await supabase.rpc("set_import_item_target", { p_item_id: itemId, ...(club.activityId ? { p_activity_id: club.activityId } : {}) });
  return notPlaced ? describeDatabaseError(notPlaced) : null;
}

// ------------------------------------------------------------------------------------------------
// Try again
// ------------------------------------------------------------------------------------------------
/** Reads clubs again that couldn't be read, and makes a new draft when someone deleted the first. */
export async function retryClubsAction(schoolSlug: string, importId: string, itemIds: string[]): Promise<{ ok: true } | { ok: false; message: string }> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(importId) || !Array.isArray(itemIds) || !itemIds.every(isId)) return { ok: false, message: GONE };
  const supabase = await createSupabaseServerClient();
  const { data: items, error } = await supabase
    .from("directory_import_items")
    .select("id, status, mode, activity_id, teachers, notices")
    .eq("school_id", school.id)
    .eq("import_id", importId)
    .in("id", itemIds);
  if (error) return { ok: false, message: describeDatabaseError(error) };

  const domains = await loadDomains(school.id);
  for (const item of items.filter((i) => i.status === "READY" && i.activity_id === null)) {
    const { error: failed } = await supabase.rpc("set_import_item_target", { p_item_id: item.id });
    if (failed) return { ok: false, message: describeDatabaseError(failed) };
    if (item.mode !== "NEW") {
      const list = leaveExisting({ teachers: item.teachers as ImportTeacher[], notices: item.notices as ImportNotice[] }, { staffDomains: domains.staff });
      await supabase.from("directory_import_items").update({ teachers: toJson(list.teachers), notices: toJson(list.notices) }).eq("id", item.id);
    }
  }

  const unread = items.filter((i) => i.status === "FAILED").map((i) => i.id);
  if (unread.length > 0) {
    const { error: notReset } = await supabase.from("directory_import_items").update({ status: "WAITING", problem: null }).in("id", unread);
    if (notReset) return { ok: false, message: describeDatabaseError(notReset) };
    const { error: stuck } = await supabase.from("directory_imports").update({ status: "READING" }).eq("id", importId).eq("status", "CHECKING");
    if (stuck) return { ok: false, message: describeDatabaseError(stuck) };
  }
  refresh();
  return { ok: true };
}
