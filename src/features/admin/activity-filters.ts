// Status groupings for the admin activity list and dashboard, so counts and filters always agree.
import type { ProfileStatus } from "@/lib/activities/catalog";
import type { ActivitySummary } from "@/features/activities/queries";

export type AdminFilter = {
  key: string;
  label: string;
  matches: (activity: Pick<ActivitySummary, "status" | "maintainers" | "waitingEditors">) => boolean;
};

const byStatus = (...statuses: ProfileStatus[]) => (a: Pick<ActivitySummary, "status">) => statuses.includes(a.status);

export const ADMIN_FILTERS: AdminFilter[] = [
  { key: "all", label: "All", matches: () => true },
  { key: "review", label: "Waiting for review", matches: byStatus("SUBMITTED") },
  { key: "approved", label: "Approved", matches: byStatus("APPROVED") },
  { key: "changes", label: "Needs changes", matches: byStatus("NEEDS_REVISION") },
  { key: "draft", label: "Drafts", matches: byStatus("DRAFT") },
  { key: "not-started", label: "Not started", matches: byStatus("SETUP", "STAFF_ASSIGNED", "INVITED") },
  { key: "published", label: "Published", matches: byStatus("PUBLISHED") },
  { key: "inactive", label: "Inactive", matches: byStatus("INACTIVE") },
  { key: "unassigned", label: "No staff assigned", matches: (a) => a.maintainers.length === 0 && a.waitingEditors.length === 0 },
];

export function findAdminFilter(key: unknown): AdminFilter {
  return ADMIN_FILTERS.find((f) => f.key === key) ?? ADMIN_FILTERS[0]!;
}

export function adminFilterHref(schoolSlug: string, key: string): string {
  return key === "all" ? `/s/${schoolSlug}/admin/activities` : `/s/${schoolSlug}/admin/activities?show=${key}`;
}
