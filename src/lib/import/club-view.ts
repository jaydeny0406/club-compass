// What the check screen shows about one club, and which group it belongs in. Plain data, so the
// server page can build it and the browser can display it.
import type { ProfileStatus, TeamFormat } from "@/lib/activities/catalog";
import type { Database } from "@/types/database";
import type { SiteComparison } from "./compare-site";
import type { ImportNotice, ImportTeacher } from "./types";

type Enums = Database["public"]["Enums"];
export type ItemStatus = Enums["import_item_status"];
export type ItemMode = Enums["import_item_mode"];

/** What an import did, or is going to do, with a club. */
export type ImportUse = { mode: string; status: string; import: { status: string } | null };
/** Made by an import that isn't finished, and not published or handed to a teacher yet. */
export const isOpenImportDraft = (uses: ImportUse[]) =>
  uses.some((u) => u.mode === "NEW" && u.status !== "PUBLISHED" && u.status !== "HANDED_OVER" && u.import?.status !== "DONE");

/**
 * "editor": can edit this page already. "waiting": was given access before, and has it once they
 * sign in. The next two are new: "account" gets access right away, "first-sign-in" at that moment.
 * "off": an administrator turned their access to the school off, so they can't get a club.
 */
export type TeacherAccess = "editor" | "waiting" | "account" | "first-sign-in" | "off";
export type TeacherView = ImportTeacher & {
  access: TeacherAccess;
  /** Has one of the school's own staff addresses, so they can be ticked. */
  isStaff: boolean;
};

export type ClubView = {
  id: string;
  name: string;
  status: ItemStatus;
  mode: ItemMode;
  problem: string | null;
  notices: ImportNotice[];
  teachers: TeacherView[];
  /** The hidden draft made for this club, or the page that is already on the site. */
  page: {
    id: string;
    slug: string;
    name: string;
    status: ProfileStatus;
    typeId: string;
    typeName: string;
    categoryId: string | null;
    categoryName: string | null;
    colorKey: string | null;
    teamFormat: TeamFormat | null;
    schedule: string | null;
    summary: string | null;
  } | null;
  /** Required answers that are still missing. */
  missing: { label: string; step: number }[];
  /** Only for a club that is already on the site. */
  comparison: SiteComparison | null;
};

export type ClubGroup = "failed" | "look" | "incomplete" | "ready" | "existing" | "same" | "skipped" | "reading" | "finished";

/** True for a teacher this import doesn't have to give access to. */
export const hasAccess = ({ access }: Pick<TeacherView, "access">) => access === "editor" || access === "waiting";

export const openChecks = (club: Pick<ClubView, "notices">) => club.notices.filter((n) => n.level === "check" && !n.done);

/** The document has nothing to add to a page that is already on the site. */
export function hasNothingNew({ mode, comparison, teachers }: Pick<ClubView, "mode" | "comparison" | "teachers">): boolean {
  if (mode === "NEW" || !comparison) return false;
  if (comparison.adds.length > 0 || (mode === "REPLACE" && comparison.differs.length > 0)) return false;
  return !teachers.some((t) => t.include && !hasAccess(t));
}

type Groupable = Pick<ClubView, "status" | "mode" | "missing" | "notices" | "comparison" | "teachers">;

export function groupOf(club: Groupable): ClubGroup {
  switch (club.status) {
    case "WAITING":
    case "READING":
      return "reading";
    case "FAILED":
      return "failed";
    case "SKIPPED":
      return "skipped";
    case "PUBLISHED":
    case "HANDED_OVER":
      return "finished";
    case "READY":
      if (hasNothingNew(club) && openChecks(club).length === 0) return "same";
      if (club.missing.length > 0) return "incomplete";
      if (openChecks(club).length > 0) return "look";
      return club.mode === "NEW" ? "ready" : "existing";
  }
}

/** The clubs the one-click publish button covers: nothing missing and nothing left to look at. */
export const canPublish = (club: Groupable) => ["ready", "existing"].includes(groupOf(club));

/** True when a teacher can edit the page once it is published or handed over. */
export function hasEditor(club: Pick<ClubView, "teachers">): boolean {
  return club.teachers.some((t) => hasAccess(t) || (t.include && Boolean(t.email) && t.access !== "off"));
}

/** How many teachers get access when these clubs are published: right away, or when they first sign in. */
export function countNewEditors(clubs: Pick<ClubView, "teachers">[]): { now: number; later: number } {
  const emails = (access: TeacherAccess) =>
    new Set(clubs.flatMap((c) => c.teachers.filter((t) => t.include && t.email && t.access === access).map((t) => t.email)));
  return { now: emails("account").size, later: emails("first-sign-in").size };
}
