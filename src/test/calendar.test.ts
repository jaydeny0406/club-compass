import { buildWeek, firstDayFrom, missingFromCalendar, toCalendarClub, type CalendarData, type CalendarItem, type OwnEvent } from "@/lib/calendar/items";
import { layOutDay, visibleHours } from "@/lib/calendar/layout";
import { findOverlaps, groupOverlaps } from "@/lib/calendar/overlaps";
import { formatWeek, weekFromAddress, weekStart, weekdayOf } from "@/lib/calendar/week";
import { doubtMark, itemTime, overlapHeading, overlapSentence, overlapWith, repeatText } from "@/lib/calendar/words";
import type { ActivityEvent, Meeting } from "@/lib/activities/schedule";
import { TIME_ZONE, YEAR, event as clubEvent, meeting, sparseClub } from "./club-record";

const WEEK = "2027-01-17"; // Sunday to Saturday the 23rd
let id = 0;
const own = (over: Partial<OwnEvent> = {}): OwnEvent => ({
  id: `own${++id}`, title: "Work", kind: "WORK", start: "17:00", end: "19:00", date: "2027-01-18", weekdays: [], until: null, skipped: [], location: null, ...over,
});
const club = (name: string, meetings: Partial<Meeting>[], events: Partial<ActivityEvent>[] = []) => {
  const base = sparseClub();
  return toCalendarClub(
    {
      ...base,
      activity: { ...base.activity, id: name, name, slug: name.toLowerCase().replaceAll(" ", "-") },
      meetings: meetings.map((m) => meeting({ id: `m${++id}`, ...m })),
      events: events.map((e) => clubEvent({ id: `e${++id}`, ...e })),
    },
    TIME_ZONE,
  );
};
const SCHOOL = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: "07:45", end: "15:10" }));
const data = (over: Partial<CalendarData> = {}): CalendarData => ({ year: YEAR, events: [], clubs: [], schoolHours: [], daysOff: [], ...over });
const short = (i: CalendarItem) => `${i.day.slice(5)} ${itemTime(i)} ${i.title}`;
const itemsIn = (week: string, over: Partial<CalendarData>) => buildWeek(week, data(over)).flatMap((d) => [...d.allDay, ...d.items]).map(short);
const overlapsIn = (over: Partial<CalendarData>, week = WEEK) => buildWeek(week, data(over)).flatMap(findOverlaps);
const lines = (over: Partial<CalendarData>, week = WEEK) =>
  groupOverlaps(overlapsIn(over, week)).map((g) => {
    const { when, what } = overlapSentence(g);
    return `${when}: ${what}`;
  });

describe("weeks", () => {
  it("run from Sunday to Saturday", () => {
    expect(["2027-01-17", "2027-01-20", "2027-01-23", "2027-01-24"].map(weekStart)).toEqual(["2027-01-17", "2027-01-17", "2027-01-17", "2027-01-24"]);
    expect(["2027-01-17", "2027-01-18", "2027-01-23"].map(weekdayOf)).toEqual([7, 1, 6]);
  });
  it("have a short name", () => {
    expect(formatWeek("2027-01-17")).toBe("Jan 17–23, 2027");
    expect(formatWeek("2027-01-31")).toBe("Jan 31 – Feb 6, 2027");
    expect(formatWeek("2026-12-27")).toBe("Dec 27, 2026 – Jan 2, 2027");
  });
  it("come from the page's address, or are the current one", () => {
    const today = "2026-12-30";
    expect(weekFromAddress("2027-01-20", today)).toBe("2027-01-17");
    for (const nonsense of [null, undefined, "", "soon", "2027-02-31", "0001-01-01", "9999-12-31"]) expect(weekFromAddress(nonsense, today)).toBe("2026-12-27");
  });
});

describe("the student's own events", () => {
  it("are there once, or every week on the chosen days", () => {
    expect(itemsIn(WEEK, { events: [own()] })).toEqual(["01-18 5:00–7:00 PM Work"]);
    expect(itemsIn("2027-01-24", { events: [own()] })).toEqual([]);
    const weekly = own({ weekdays: [1, 3, 5] });
    expect(itemsIn(WEEK, { events: [weekly] })).toEqual(["01-18 5:00–7:00 PM Work", "01-20 5:00–7:00 PM Work", "01-22 5:00–7:00 PM Work"]);
    expect(itemsIn("2027-06-13", { events: [weekly] })).toHaveLength(3); // also after the school year
  });
  it("start and stop on the first and last day, and leave out skipped days", () => {
    const event = own({ weekdays: [1, 3, 5], date: "2027-01-20", until: "2027-01-27", skipped: ["2027-01-22"] });
    expect(itemsIn(WEEK, { events: [event] })).toEqual(["01-20 5:00–7:00 PM Work"]);
    expect(itemsIn("2027-01-24", { events: [event] })).toEqual(["01-25 5:00–7:00 PM Work", "01-27 5:00–7:00 PM Work"]);
  });
  it("can last until midnight", () => {
    const [day] = buildWeek(WEEK, data({ events: [own({ date: "2027-01-17", start: "20:00", end: "00:00" })] }));
    expect(day!.items[0]).toMatchObject({ start: 1200, end: 1440 });
    expect(itemTime(day!.items[0]!)).toBe("8:00 PM–12:00 AM");
  });
  it("keep going on days off", () => {
    expect(itemsIn(WEEK, { events: [own()], daysOff: [{ id: "d", name: "MLK Day", from: "2027-01-18", to: "2027-01-18" }] })).toHaveLength(1);
  });
  it("find the first day of a series", () => {
    expect(firstDayFrom("2027-01-18", [2, 5])).toBe("2027-01-19");
    expect(firstDayFrom("2027-01-18", [1])).toBe("2027-01-18");
    // However many days were taken out.
    expect(firstDayFrom("2027-01-18", [1, 3], ["2027-01-18", "2027-01-20", "2027-01-25"])).toBe("2027-01-27");
  });
});

describe("a club's meetings", () => {
  const on = (m: Partial<Meeting>, week = WEEK, over: Partial<CalendarData> = {}) => itemsIn(week, { clubs: [club("Kite Club", [m])], ...over });

  it("are there every week of the school year, or between their own dates", () => {
    expect(on({ weekdays: [2, 4] })).toEqual(["01-19 3:30–5:00 PM Kite Club", "01-21 3:30–5:00 PM Kite Club"]);
    expect(on({}, "2027-07-04")).toEqual([]);
    expect(on({ start_date: "2027-01-20", end_date: "2027-04-22" })).toEqual([]);
    expect(on({ start_date: null, end_date: null })).toHaveLength(1);
    expect(on({ season: "FALL" })).toEqual([]);
    expect(on({ season: "WINTER" })).toHaveLength(1);
  });
  it("are off when school is, with the name of the day off", () => {
    const daysOff = [{ id: "d", name: "Winter break", from: "2027-01-18", to: "2027-01-19" }];
    expect(on({ weekdays: [2, 3] }, WEEK, { daysOff })).toEqual(["01-20 3:30–5:00 PM Kite Club"]);
    const week = buildWeek(WEEK, data({ daysOff, schoolHours: SCHOOL }));
    expect(week.map((d) => d.off)).toEqual([null, "Winter break", "Winter break", null, null, null, null]);
    expect(week.map((d) => d.school !== null)).toEqual([false, false, false, true, true, true, false]);
  });
  it("every other week follow the date of the first meeting", () => {
    const every = (start_date: string, weekdays: number[], weeks: string[]) => weeks.map((w) => on({ recurrence_type: "BIWEEKLY", weekdays, start_date }, w).length);
    const weeks = ["2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"];
    expect(every("2027-01-12", [2], weeks)).toEqual([1, 0, 1, 0]);
    expect(every("2027-01-19", [2], weeks)).toEqual([0, 1, 0, 1]);
    // A date on another day of the week: the first Tuesday after it counts.
    expect(every("2027-01-16", [2], weeks)).toEqual([0, 1, 0, 1]);
    // Starting on a Wednesday, the Monday and Wednesday two weeks later belong together.
    expect(every("2027-01-13", [1, 3], weeks)).toEqual([1, 0, 2, 0]);
    // Across the change to daylight saving time.
    expect(every("2027-03-02", [2], ["2027-02-28", "2027-03-07", "2027-03-14", "2027-03-28"])).toEqual([1, 0, 1, 1]);
  });
  it("every other week without a first date are there every week, as a maybe", () => {
    for (const start_date of [null, YEAR.startDate]) {
      const kites = club("Kite Club", [{ recurrence_type: "BIWEEKLY", start_date }]);
      for (const week of [WEEK, "2027-01-24"]) {
        const item = buildWeek(week, data({ clubs: [kites] })).flatMap((d) => d.items)[0]!;
        expect([item.doubts, doubtMark(item)]).toEqual([["WEEK"], "maybe"]);
      }
    }
  });
  it("of last school year are a maybe until someone checks the page", () => {
    const doubtsOf = (profile: Parameters<typeof sparseClub>[0]) => {
      const item = buildWeek(WEEK, data({ clubs: [toCalendarClub(sparseClub(profile), TIME_ZONE)] })).flatMap((d) => d.items)[0]!;
      return [item.doubts, doubtMark(item)];
    };
    expect(doubtsOf({ carried_over_at: "2026-08-01T12:00:00Z" })).toEqual([["LAST_YEAR"], "maybe"]);
    expect(doubtsOf({ carried_over_at: "2026-08-01T12:00:00Z", last_verified_at: "2026-08-20T12:00:00Z" })).toEqual([[], null]);
  });
  it("once a month are in the right week", () => {
    const monthly = (month_weeks: number[], week: string) => on({ recurrence_type: "MONTHLY", weekdays: [3], month_weeks }, week).length;
    expect([monthly([2], "2027-01-10"), monthly([2], WEEK), monthly([1, 3], WEEK)]).toEqual([1, 0, 1]);
    expect([monthly([-1], "2027-01-24"), monthly([-1], WEEK), monthly([4], "2027-01-24")]).toEqual([1, 0, 1]);
    expect([monthly([4], "2027-03-28"), monthly([-1], "2027-03-28")]).toEqual([0, 1]); // the fifth Wednesday
  });
  it("without fixed days or times are named below the calendar", () => {
    const varies: Partial<Meeting> = { recurrence_type: "VARIES", weekdays: [], start_time: null, end_time: null };
    const clubs = [
      club("Kite Club", [{}]), club("Key Club", [varies]), club("Math Team", [{}, varies]), club("Cooking", [{ recurrence_type: "MONTHLY", weekdays: [4] }]),
      club("Chess Club", []), club("Book Club", [], [{}]),
    ];
    expect(missingFromCalendar(clubs).map((c) => `${c.name}${c.partly ? " partly" : ""}`)).toEqual(["Key Club", "Math Team partly", "Cooking", "Chess Club", "Book Club partly"]);
    expect(itemsIn(WEEK, { clubs })).toHaveLength(2);
  });
  it("say it when the time isn't certain", () => {
    const [noEnd, about] = [club("Stargazers", [{ end_time: null }]), club("Build", [{ schedule_precision: "APPROXIMATE" }])].map((c) => buildWeek(WEEK, data({ clubs: [c] }))[2]!.items[0]!);
    expect([itemTime(noEnd!), noEnd!.end - noEnd!.start]).toEqual(["From 3:30 PM", 60]);
    expect(itemTime(about!)).toBe("About 3:30–5:00 PM");
  });
});

describe("a club's dated events", () => {
  const on = (e: Partial<ActivityEvent>, week = "2027-02-14", over: Partial<CalendarData> = {}) => itemsIn(week, { clubs: [club("Science Olympiad", [], [e])], ...over });

  it("are on their own day, in the school's time, also on a day off", () => {
    expect(on({})).toEqual(["02-20 7:00 AM–5:00 PM Science Olympiad: Regional tournament"]);
    expect(on({}, "2027-02-14", { daysOff: [{ id: "d", name: "Break", from: "2027-02-15", to: "2027-02-20" }] })).toHaveLength(1);
    expect(on({ title: "Science Olympiad State" })).toEqual(["02-20 7:00 AM–5:00 PM Science Olympiad State"]);
    expect(on({ show_on_calendar: false })).toEqual([]);
  });
  it("last all day, several days, or past midnight", () => {
    const midnight = { starts_at: "2027-02-18T06:00:00Z", ends_at: "2027-02-20T06:00:00Z", all_day: true };
    expect(on(midnight)).toEqual(["02-18 All day Science Olympiad: Regional tournament", "02-19 All day Science Olympiad: Regional tournament"]);
    expect(on({ starts_at: "2027-02-19T14:00:00Z", ends_at: "2027-02-21T02:00:00Z" })).toEqual(["02-19 All day Science Olympiad: Regional tournament", "02-20 All day Science Olympiad: Regional tournament"]);
    const lockIn = club("Chess", [], [{ title: "Lock-in", starts_at: "2027-02-20T02:00:00Z", ends_at: "2027-02-20T13:00:00Z" }]);
    const items = buildWeek("2027-02-14", data({ clubs: [lockIn] })).flatMap((d) => d.items);
    expect(items.map(short)).toEqual(["02-19 8:00 PM–12:00 AM Chess: Lock-in", "02-20 12:00–7:00 AM Chess: Lock-in"]);
    expect(items[0]!.detail).toBe("Fri, Feb 19, 2027 8:00 PM – Sat, Feb 20, 2027 7:00 AM");
  });
});

describe("overlaps", () => {
  // The four examples of the product spec.
  it("Monday work 5:00-7:00 and an activity 4:30-5:30 overlap 5:00-5:30", () => {
    expect(lines({ events: [own()], clubs: [club("Robotics Club", [{ weekdays: [1], start_time: "16:30:00", end_time: "17:30:00" }])] })).toEqual([
      "Monday, Jan 18, 5:00–5:30 PM: Robotics Club and Work are at the same time.",
    ]);
  });
  it("Tuesday 3:30-4:30 and 4:30-5:30 only touch", () => {
    const tuesday = { date: "2027-01-19" };
    expect(overlapsIn({ events: [own({ ...tuesday, start: "15:30", end: "16:30" }), own({ ...tuesday, start: "16:30", end: "17:30" })] })).toEqual([]);
  });
  it("Wednesday and Thursday 3:00-5:00 are different days", () => {
    expect(overlapsIn({ events: [own({ date: "2027-01-20", start: "15:00", end: "17:00" }), own({ date: "2027-01-21", start: "15:00", end: "17:00" })] })).toEqual([]);
  });
  it("a Friday event 6:00-8:00 and a busy evening 5:00-7:00 overlap 6:00-7:00", () => {
    const show = club("Drama Club", [], [{ title: "Show", starts_at: "2027-01-23T00:00:00Z", ends_at: "2027-01-23T02:00:00Z" }]);
    expect(lines({ events: [own({ weekdays: [1, 3, 5] })], clubs: [show] })).toEqual(["Friday, Jan 22, 6:00–7:00 PM: Work and Drama Club: Show are at the same time."]);
  });

  it("with school are only about the student's own events", () => {
    const lunch = club("Chess Club", [{ weekdays: [3], start_time: "11:30:00", end_time: "12:15:00" }]);
    const dentist = own({ title: "Dentist", kind: "OTHER", date: "2027-01-21", start: "13:00", end: "14:00" });
    const after = own({ date: "2027-01-22", start: "15:10", end: "16:00" });
    expect(lines({ events: [dentist, after], clubs: [lunch], schoolHours: SCHOOL })).toEqual(["Thursday, Jan 21, 1:00–2:00 PM: Dentist and School are at the same time."]);
    expect(lines({ events: [dentist], schoolHours: SCHOOL, daysOff: [{ id: "d", name: "Break", from: "2027-01-21", to: "2027-01-21" }] })).toEqual([]);
  });
  it("with school go by the hours of that day, such as a late start on Wednesdays", () => {
    const schoolHours = SCHOOL.map((h) => (h.weekday === 3 ? { ...h, start: "09:00" } : h));
    const run = own({ title: "Morning run", weekdays: [2, 3], start: "08:00", end: "09:00" });
    expect(lines({ events: [run], schoolHours })).toEqual(["Tuesday, Jan 19, 8:00–9:00 AM: Morning run and School are at the same time."]);
  });
  it("are found between two clubs, but not within one", () => {
    const olympiad = club("Science Olympiad", [{}, { start_time: "16:00:00", end_time: "18:00:00" }]);
    expect(overlapsIn({ clubs: [olympiad] })).toEqual([]);
    expect(lines({ clubs: [olympiad, club("Kite Club", [{ start_time: "15:15:00", end_time: "15:45:00" }])] })).toEqual([
      "Tuesday, Jan 19, 3:30–3:45 PM: Kite Club and Science Olympiad are at the same time.",
    ]);
  });
  it("are only possible when a time isn't certain", () => {
    const work = own({ date: "2027-01-19", start: "16:00", end: "18:00" });
    for (const unsure of [{ recurrence_type: "BIWEEKLY" }, { schedule_precision: "TENTATIVE" }, { schedule_precision: "APPROXIMATE" }, { end_time: null }] as Partial<Meeting>[]) {
      const [overlap] = overlapsIn({ events: [work], clubs: [club("Kite Club", [unsure])] });
      expect(overlap).toMatchObject({ sure: false, start: 960 });
    }
    const [old] = overlapsIn({ events: [work], clubs: [{ ...club("Kite Club", [{}]), lastYear: true }] });
    expect(old).toMatchObject({ sure: false, start: 960 });
    const allDay = club("Math Team", [], [{ title: "State", all_day: true, starts_at: "2027-01-19T06:00:00Z", ends_at: "2027-01-20T06:00:00Z" }]);
    expect(lines({ events: [work], clubs: [allDay] })).toEqual(["Tuesday, Jan 19: Math Team: State and Work might be at the same time."]);
  });
  it("leave out cancelled events and deadlines", () => {
    const during = { starts_at: "2027-01-19T23:00:00Z", ends_at: "2027-01-20T00:00:00Z" };
    const work = own({ date: "2027-01-19" });
    expect(overlapsIn({ events: [work], clubs: [club("A", [], [during])] })).toHaveLength(1);
    expect(overlapsIn({ events: [work], clubs: [club("A", [], [{ ...during, event_status: "CANCELLED" }])] })).toEqual([]);
    expect(overlapsIn({ events: [work], clubs: [club("A", [], [{ ...during, event_type: "APPLICATION_DEADLINE" }])] })).toEqual([]);
  });
  it("of three things at once are one line, and separate times are separate lines", () => {
    const tuesday = { date: "2027-01-19" };
    const three = [own({ ...tuesday, title: "A", start: "15:30", end: "17:00" }), own({ ...tuesday, title: "B", start: "15:30", end: "16:30" }), own({ ...tuesday, title: "C", start: "16:00", end: "18:00" })];
    expect(lines({ events: three })).toEqual(["Tuesday, Jan 19, 3:30–5:00 PM: B, A and C are at the same time."]);
    const chain = [own({ ...tuesday, title: "A", start: "15:00", end: "16:00" }), own({ ...tuesday, title: "B", start: "15:30", end: "18:00" }), own({ ...tuesday, title: "C", start: "17:00", end: "19:00" })];
    expect(lines({ events: chain })).toEqual(["Tuesday, Jan 19, 3:30–4:00 PM: A and B are at the same time.", "Tuesday, Jan 19, 5:00–6:00 PM: B and C are at the same time."]);
  });
  it("are counted in the heading", () => {
    const sure = { sure: true } as never;
    const possible = { sure: false } as never;
    expect([[sure], [sure, sure], [possible], [sure, possible, possible]].map(overlapHeading)).toEqual([
      "1 overlap this week", "2 overlaps this week", "1 possible overlap this week", "1 overlap and 2 possible overlaps this week",
    ]);
  });
  it("say what the other one is", () => {
    const [overlap] = overlapsIn({ events: [own({ title: "Work" }), own({ title: "Choir", start: "18:30", end: "20:00" })] });
    expect([overlapWith(overlap!.a, overlap!), overlapWith(overlap!.b, overlap!)]).toEqual([["Overlaps with Choir", "6:30–7:00 PM"], ["Overlaps with Work", "6:30–7:00 PM"]]);
  });
});

describe("the grid", () => {
  const layout = (events: Partial<OwnEvent>[], over: Partial<CalendarData> = {}) => {
    const day = buildWeek(WEEK, data({ events: events.map((e) => own({ date: "2027-01-19", ...e })), ...over }))[2]!;
    return { day, ...layOutDay(day, findOverlaps(day)) };
  };
  const columns = (events: Partial<OwnEvent>[]) => layout(events).blocks.map((b) => `${b.item.title} ${b.column + 1}/${b.columns}`);

  it("puts things at the same time side by side", () => {
    expect(columns([{ title: "A", start: "15:00", end: "17:00" }, { title: "B", start: "15:30", end: "16:00" }, { title: "C", start: "16:00", end: "18:00" }, { title: "D", start: "18:00", end: "19:00" }])).toEqual([
      "A 1/2", "B 2/2", "C 2/2", "D 1/1",
    ]);
  });
  it("gives a very short event room for its name", () => {
    expect(columns([{ title: "A", start: "15:00", end: "15:05" }, { title: "B", start: "15:10", end: "16:00" }])).toEqual(["A 1/2", "B 2/2"]);
  });
  it("marks exactly the part that overlaps, once", () => {
    const { blocks, labels } = layout([{ title: "A", start: "15:00", end: "17:00" }, { title: "B", start: "16:00", end: "18:00" }, { title: "C", start: "16:30", end: "19:00" }]);
    expect(blocks.map((b) => [b.sure, b.possible])).toEqual([[[{ start: 960, end: 1020 }], []], [[{ start: 960, end: 1080 }], []], [[{ start: 990, end: 1080 }], []]]);
    expect(labels).toEqual([{ start: 875, text: "Overlap", time: "4:00–6:00", sure: true }]);
  });
  it("puts the red label below when there is no room above", () => {
    const pair = [{ start: "16:00", end: "17:00" }, { start: "16:30", end: "18:00" }];
    expect(layout(pair).labels[0]!.start).toBe(935);
    expect(layout([{ start: "15:00", end: "16:00" }, ...pair]).labels[0]!.start).toBe(1080);
    expect(layout([{ start: "15:00", end: "16:00" }, ...pair, { start: "18:00", end: "19:00" }]).labels[0]!.start).toBe(935);
  });
  it("counts several overlaps in one label, and marks school too", () => {
    const { labels } = layout([{ title: "A", start: "14:30", end: "16:00" }, { title: "B", start: "15:30", end: "17:00" }], { schoolHours: SCHOOL });
    expect(labels).toEqual([{ start: 845, text: "2 overlaps", time: null, sure: true }]);
  });
  it("shows 6 AM to 10 PM, and more when needed", () => {
    const hours = (events: Partial<OwnEvent>[]) => {
      const { day, blocks, labels } = layout(events);
      return visibleHours([day], [{ blocks, labels }]);
    };
    expect(hours([{}])).toEqual({ from: 6, to: 22 });
    expect(hours([{ start: "05:30", end: "06:30" }, { title: "Party", start: "20:00", end: "00:00" }])).toEqual({ from: 5, to: 24 });
    // Room for the label above, or below, and for the name of something short.
    expect(hours([{ start: "06:00", end: "07:00" }, { start: "06:30", end: "07:30" }])).toEqual({ from: 5, to: 22 });
    expect(hours([{ start: "19:00", end: "20:00" }, { start: "20:00", end: "22:00" }, { start: "21:00", end: "22:00" }])).toEqual({ from: 6, to: 23 });
    expect(hours([{ start: "21:50", end: "22:00" }])).toEqual({ from: 6, to: 23 });
    // The day ends at midnight, for the label too.
    expect(hours([{ start: "19:00", end: "20:00" }, { start: "20:00", end: "00:00" }, { start: "21:00", end: "00:00" }])).toEqual({ from: 6, to: 24 });
    expect(hours([{ start: "23:50", end: "00:00" }])).toEqual({ from: 6, to: 24 });
  });
});

describe("in words", () => {
  it("says how often something repeats", () => {
    expect(repeatText({ weekdays: [5, 1, 3], until: null })).toBe("Every Monday, Wednesday and Friday");
    expect(repeatText({ weekdays: [2], until: "2027-05-28" })).toBe("Every Tuesday until May 28, 2027");
    expect(repeatText({ weekdays: [1, 2, 3, 4, 5, 6, 7], until: null })).toBe("Every day");
  });
});
