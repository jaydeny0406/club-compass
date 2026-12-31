// Groups of clubs for the administrators' list and to-do list, so that both always count the same.
import type { ProfileStatus } from "@/lib/activities/catalog";
import type { ActivitySummary } from "@/features/activities/queries";

type Filterable = Pick<ActivitySummary, "status" | "maintainers" | "waitingEditors" | "unchecked">;

export type AdminFilter = {
  key: string;
  label: string;
  matches: (activity: Filterable) => boolean;
  /** Only offered while it is on: it is an address for a link on the first admin page. */
  linkOnly?: boolean;
};

const byStatus = (...statuses: ProfileStatus[]) => (a: Pick<Filterable, "status">) => statuses.includes(a.status);

export const ADMIN_FILTERS: AdminFilter[] = [
  { key: "all", label: "All", matches: () => true },
  { key: "review", label: "Waiting for review", matches: byStatus("SUBMITTED") },
  // A hidden club needs no teacher.
  { key: "unassigned", label: "Without a teacher", matches: (a) => a.status !== "INACTIVE" && a.maintainers.length === 0 && a.waitingEditors.length === 0 },
  { key: "unchecked", label: "Not checked this year", matches: (a) => a.status === "PUBLISHED" && a.unchecked !== null },
  { key: "approved", label: "Approved", matches: byStatus("APPROVED") },
  { key: "changes", label: "Needs changes", matches: byStatus("NEEDS_REVISION") },
  { key: "draft", label: "Drafts", matches: byStatus("DRAFT") },
  { key: "not-started", label: "Not started", matches: byStatus("SETUP", "STAFF_ASSIGNED", "INVITED") },
  { key: "published", label: "Published", matches: byStatus("PUBLISHED") },
  { key: "not-published", label: "Not published", matches: (a) => a.status !== "PUBLISHED", linkOnly: true },
  { key: "inactive", label: "Inactive", matches: byStatus("INACTIVE") },
];

export function findAdminFilter(key: unknown): AdminFilter {
  return ADMIN_FILTERS.find((f) => f.key === key) ?? ADMIN_FILTERS[0]!;
}

export function adminFilterHref(schoolSlug: string, key: string): string {
  return key === "all" ? `/s/${schoolSlug}/admin/activities` : `/s/${schoolSlug}/admin/activities?show=${key}`;
}
