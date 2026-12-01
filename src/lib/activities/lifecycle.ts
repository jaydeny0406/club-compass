// Which status actions to offer, mirroring the database's lifecycle guard
// (private.guard_profile_update). The database remains the authority.
import type { ProfileStatus } from "./catalog";

export const STATUS_ACTION_TARGET = {
  submit: "SUBMITTED",
  publish: "PUBLISHED",
  approve: "APPROVED",
  return: "NEEDS_REVISION",
  unpublish: "DRAFT",
  deactivate: "INACTIVE",
  reactivate: "DRAFT",
} as const satisfies Record<string, ProfileStatus>;

export type StatusAction = keyof typeof STATUS_ACTION_TARGET;

export function isStatusAction(value: unknown): value is StatusAction {
  return typeof value === "string" && Object.hasOwn(STATUS_ACTION_TARGET, value);
}

/** Statuses staff are still working on (not yet handed to an admin). */
const IN_PROGRESS: ProfileStatus[] = ["SETUP", "STAFF_ASSIGNED", "INVITED", "DRAFT", "NEEDS_REVISION"];

/** Actions that require every required answer to be filled in. */
export const NEEDS_COMPLETE_PROFILE: StatusAction[] = ["submit", "publish", "approve"];

export function availableActions({
  status,
  isAdmin,
  requireReview,
}: {
  status: ProfileStatus;
  isAdmin: boolean;
  requireReview: boolean;
}): StatusAction[] {
  const actions: StatusAction[] = [];
  const inProgress = IN_PROGRESS.includes(status);

  if (isAdmin) {
    if (inProgress || status === "SUBMITTED" || status === "APPROVED") actions.push("publish");
    if (status === "SUBMITTED") actions.push("approve");
    if (status === "SUBMITTED" || status === "APPROVED") actions.push("return");
    if (status === "PUBLISHED") actions.push("unpublish");
    actions.push(status === "INACTIVE" ? "reactivate" : "deactivate");
    return actions;
  }

  if (inProgress) actions.push(requireReview ? "submit" : "publish");
  if (status === "SUBMITTED" && !requireReview) actions.push("publish");
  if (status === "APPROVED") actions.push("publish");
  return actions;
}

export type StaffGroupKey = "drafts" | "review" | "published" | "inactive";

/**
 * How "My Activities" groups a staff member's activities, top to bottom. Drafts come first
 * because they still need work. Each group has its own color (see the staff activities page).
 */
export const STAFF_GROUPS: { key: StaffGroupKey; title: string; description: string; statuses: ProfileStatus[] }[] = [
  {
    key: "drafts",
    title: "Drafts",
    description: "Students can't see these yet. Fill in the required answers, then submit.",
    statuses: IN_PROGRESS,
  },
  {
    key: "review",
    title: "Waiting for review",
    description: "Submitted. An administrator will publish it or send it back with notes.",
    statuses: ["SUBMITTED", "APPROVED"],
  },
  {
    key: "published",
    title: "Published",
    description: "Students can see these. Changes you save appear right away.",
    statuses: ["PUBLISHED"],
  },
  {
    key: "inactive",
    title: "Inactive",
    description: "Hidden from students. Ask an administrator to reactivate one.",
    statuses: ["INACTIVE"],
  },
];

export function staffGroupFor(status: ProfileStatus): StaffGroupKey {
  return STAFF_GROUPS.find((g) => g.statuses.includes(status))?.key ?? "drafts";
}
