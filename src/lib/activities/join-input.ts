import type { ActivityRecord } from "./records";
import { computeJoinStatus, type JoinInput, type JoinStatus } from "./join-status";
import { JOIN_EVENT_TYPES, eventLocalDate } from "./schedule";

/** Builds the join-status input from a stored activity, using the school's timezone. */
export function joinInputFor(record: ActivityRecord, timeZone: string): JoinInput {
  const { profile } = record;
  return {
    joinType: profile.join_type,
    joinAnyTime: profile.join_any_time,
    signupDeadline: profile.join_window_end,
    deadlines: record.events
      .filter((e) => JOIN_EVENT_TYPES.includes(e.event_type))
      .map((e) => ({ type: e.event_type, title: e.title, date: eventLocalDate(e, timeZone), status: e.event_status })),
    yearStart: record.year.startDate,
    yearEnd: record.year.endDate,
  };
}

/** "Can I join?" on `today` ("YYYY-MM-DD" in the school's timezone). */
export function joinStatusFor(record: ActivityRecord, timeZone: string, today: string): JoinStatus {
  return computeJoinStatus(joinInputFor(record, timeZone), today);
}
