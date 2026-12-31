// The history in words: "Ms. Patel sent Science Olympiad for review."
import type { ProfileStatus } from "@/lib/activities/catalog";
import type { Database } from "@/types/database";

export type LogAction = Database["public"]["Enums"]["log_action"];

export type LogEntry = {
  id: number;
  at: string;
  action: LogAction;
  detail: string | null;
  /** Null for a deleted account, and for maintenance outside the site. */
  who: string | null;
  about: string | null;
  /** Its id is null once the club is deleted. */
  club: { id: string | null; name: string } | null;
};

/** A sentence around the club's name, so that the name can be a link. */
export type LogSentence = { who: string; before: string; after: string };

const STATUS_WORDS: Partial<Record<ProfileStatus, [before: string, after: string]>> = {
  DRAFT: ["turned", "back into a draft"],
  SUBMITTED: ["sent", "for review"],
  NEEDS_REVISION: ["sent", "back to its teacher with a note"],
  APPROVED: ["approved", ""],
  PUBLISHED: ["published", ""],
  INACTIVE: ["marked", "inactive"],
};

function words({ action, detail, about }: LogEntry): [before: string, after: string] {
  const person = about ?? detail ?? "someone";
  switch (action) {
    case "CLUB_ADDED":
      return ["added", ""];
    case "CLUB_EDITED":
      return ["changed the page of", ""];
    case "CLUB_DELETED":
      return ["deleted", ""];
    case "STATUS":
      return STATUS_WORDS[detail as ProfileStatus] ?? ["changed the status of", ""];
    case "CHECKED":
      return ["confirmed that the page of", "is up to date"];
    case "PICTURE_ADDED":
      return ["added a picture to", ""];
    case "PICTURE_REMOVED":
      return ["took away the picture of", ""];
    case "TEACHER_ADDED":
      return [`added ${person} as a teacher of`, ""];
    case "TEACHER_REMOVED":
      return [`removed ${person} from`, ""];
    case "ROLE":
      return [detail === "ADMIN" ? `made ${about ?? "someone"} an administrator` : `took away the admin access of ${about ?? "someone"}`, ""];
    case "ACCESS_OFF":
      return [`turned off the access of ${person}`, ""];
    case "ACCESS_ON":
      return [`turned the access of ${person} back on`, ""];
    case "SCHOOL_YEAR":
      return [`started the school year ${detail ?? ""}`.trim(), ""];
  }
}

export function describeLogEntry(entry: LogEntry): LogSentence {
  const [before, after] = words(entry);
  return { who: entry.who ?? "Someone", before, after };
}
