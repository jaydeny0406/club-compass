// Two made-up clubs for tests: one with every answer, and one with only the required ones.
import type { ActivityRecord } from "@/lib/activities/records";
import type { ActivityEvent, Meeting } from "@/lib/activities/schedule";

export const YEAR = { id: "y1", label: "2026-2027", startDate: "2026-08-12", endDate: "2027-05-28" };
export const TIME_ZONE = "America/Chicago";
export const TODAY = "2026-12-26";

const stamps = { created_at: "2026-09-01T12:00:00Z", updated_at: "2026-09-01T12:00:00Z", created_by: null, updated_by: null };
const keys = { school_id: "s1", activity_id: "a1", profile_id: "p1" };

export const meeting = (over: Partial<Meeting> = {}): Meeting => ({
  ...keys, ...stamps, id: "m1", title: null, recurrence_type: "WEEKLY", weekdays: [2], month_weeks: [], start_time: "15:30:00", end_time: "17:00:00",
  start_date: YEAR.startDate, end_date: YEAR.endDate, season: null, location: null, attendance_requirement: "REQUIRED", schedule_precision: "EXACT",
  notes: null, sort_order: 0, ...over,
});

export const event = (over: Partial<ActivityEvent> = {}): ActivityEvent => ({
  ...keys, ...stamps, id: "e1", title: "Regional tournament", event_type: "TOURNAMENT", event_status: "CONFIRMED", all_day: false,
  starts_at: "2027-02-20T13:00:00Z", ends_at: "2027-02-20T23:00:00Z", location: null, attendance_requirement: "VARIES", description: null,
  external_url: null, travel_note: null, show_on_calendar: true, ...over,
});

/** Only what a club needs before it can be published. */
export function sparseClub(profile: Partial<ActivityRecord["profile"]> = {}, over: Partial<ActivityRecord> = {}): ActivityRecord {
  return {
    activity: { id: "a1", schoolId: "s1", slug: "kite-club", name: "Kite Club", activityTypeId: "t1", typeName: "Club", tags: [], picture: null, isRetired: false, updatedAt: "2026-12-01T12:00:00Z" },
    categories: [{ id: "c1", name: "Recreation", code: "RECREATION", colorKey: "recreation", isPrimary: true }],
    meetings: [meeting({ start_time: "15:15:00", end_time: "16:15:00" })],
    events: [],
    year: YEAR,
    profile: {
      ...stamps, id: "p1", school_id: "s1", activity_id: "a1", academic_year_id: "y1", status: "PUBLISHED", summary: "We build and fly kites.",
      typical_session: null, natures: [], team_format: "INDIVIDUAL", seasons: [], approx_participants: null, major_events_per_year: null, service_hours: null,
      join_type: null, join_type_other: null, join_any_time: null, join_window_end: null, join_window_note: null, signup_url: null, schedule_notes: null,
      sponsors: [], student_leaders: [], website_url: null, social_links: [], submitted_at: null, published_at: null, last_verified_at: null,
      reviewed_at: null, reviewed_by: null, review_note: null, imported_at: null, carried_over_at: null, ...profile,
    },
    ...over,
  };
}

/** The club in the approved picture (docs/design/club-page/1-full-club.png). */
export function fullClub(profile: Partial<ActivityRecord["profile"]> = {}): ActivityRecord {
  const club = sparseClub({
    summary: "A team science competition: build devices and test your knowledge.",
    typical_session: "Quick announcements, then event partners split up.",
    natures: ["COMPETITIVE", "ACADEMIC"],
    team_format: "BOTH",
    seasons: ["FALL", "WINTER", "SPRING"],
    approx_participants: 45,
    major_events_per_year: 8,
    service_hours: "NO",
    join_type: "TRYOUT",
    join_any_time: "NO",
    join_window_end: "2026-09-18",
    join_window_note: "Interest meeting in late August.",
    signup_url: "https://forms.example.com/join",
    sponsors: [{ name: "Ms. Patel", title: "Head sponsor", email: "sponsor@school.test" }],
    student_leaders: [{ name: "Priya S.", title: "Captain" }],
    website_url: "https://scioly.example.com",
    social_links: ["https://www.instagram.com/example"],
    ...profile,
  });
  return {
    ...club,
    activity: { ...club.activity, name: "Science Olympiad", slug: "science-olympiad", typeName: "Competition Team", tags: ["science", "engineering"] },
    categories: [{ id: "c2", name: "STEM", code: "STEM", colorKey: "stem", isPrimary: true }],
    meetings: [
      meeting({ id: "m1", title: "Team practice", location: "Room 214", start_date: "2026-09-08", end_date: "2027-04-24" }),
      meeting({ id: "m2", title: "Build sessions", weekdays: [4], end_time: "17:30:00", start_date: "2027-01-07", end_date: "2027-04-22", attendance_requirement: "OPTIONAL", schedule_precision: "APPROXIMATE" }),
    ],
    events: [
      event({ id: "e0", title: "Fall invitational", starts_at: "2026-11-07T14:00:00Z", ends_at: null }),
      event({ id: "e1", location: "Naperville Central HS", attendance_requirement: "REQUIRED" }),
      event({ id: "e2", title: "State tournament", starts_at: "2027-04-24T05:00:00Z", ends_at: null, all_day: true, event_status: "TENTATIVE" }),
    ],
  };
}
