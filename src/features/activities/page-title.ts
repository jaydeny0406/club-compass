import "server-only";
import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { loadEditableRecord } from "./queries";

/** The browser title of a staff page about one club. The page needs the same club, so it is only loaded once. */
export async function staffPageTitle(params: Promise<{ schoolSlug: string; activityId: string }>, title: (club: string) => string): Promise<Metadata> {
  const { schoolSlug, activityId } = await params;
  const record = await loadEditableRecord(await requireArea(schoolSlug, "staff"), activityId);
  return { title: record ? title(record.activity.name) : "Page not found" };
}
