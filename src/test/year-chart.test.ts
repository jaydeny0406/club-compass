import { yearStretches } from "@/lib/activities/weekly-hours";
import { buildYearChart, type ChartEvent } from "@/lib/activities/year-chart";
import { YEAR, meeting } from "./club-record";

const practice = meeting({ start_date: "2026-09-08", end_date: "2027-04-24" });
const build = meeting({ weekdays: [4], end_time: "17:30:00", start_date: "2027-01-07", end_date: "2027-04-22" });
const on = (date: string, title = "Game"): ChartEvent => ({ id: `${date} ${title}`, title, date });
const chart = (events: ChartEvent[] = [], meetings = [practice, build]) => buildYearChart(meetings, events, YEAR)!;

describe("the school year at a glance", () => {
  it("draws one bar for every change in hours, the busiest one tallest", () => {
    const { bars, months } = chart();
    expect(months).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
    // Practice goes on for two days after the last build session: too short for a bar of its own.
    expect(bars.map(({ from, lastDay, hours, busiest }) => ({ from, lastDay, hours, busiest }))).toEqual([
      { from: "2026-09-08", lastDay: "2027-01-06", hours: 1.5, busiest: false },
      { from: "2027-01-07", lastDay: "2027-04-24", hours: 3.5, busiest: true },
    ]);
    expect(bars[0]!.height).toBeLessThan(bars[1]!.height);
    expect(bars[0]!.left + bars[0]!.width).toBeCloseTo(bars[1]!.left);
    expect(bars[1]!.left + bars[1]!.width).toBeLessThan(1);
  });

  it("starts in September, unless something of the club's own happens in summer", () => {
    expect(chart([], [meeting()]).months.at(0)).toBe("2026-09");
    expect(chart([], [meeting()]).bars[0]).toMatchObject({ left: 0, from: "2026-08-12", lastDay: "2027-05-28" });
    expect(chart([], [meeting({ start_date: "2026-08-17" })]).months.at(0)).toBe("2026-08");
    expect(chart([on("2027-06-12")]).months.at(-1)).toBe("2027-06");
    expect(chart([on("2027-08-20")]).pins).toEqual([]);
  });

  it("has nothing to draw when no hours are known", () => {
    expect(buildYearChart([], [on("2027-02-20")], YEAR)).toBeNull();
    expect(buildYearChart([meeting({ end_time: null })], [], YEAR)).toBeNull();
  });

  it("puts events on top of the bar of that day, in order", () => {
    const { pins, bars } = chart([on("2027-05-08", "Banquet"), on("2027-02-20", "Regional tournament"), on("2026-10-10", "Invitational")]);
    expect(pins.map((p) => p.title)).toEqual(["Invitational", "Regional tournament", "Banquet"]);
    expect(pins.map((p) => p.bottom)).toEqual([bars[0]!.height, bars[1]!.height, 0]);
  });

  it("gives names their own line when they would touch", () => {
    const { pins, rows } = chart([on("2027-02-20", "Regional tournament"), on("2027-04-24", "State tournament")]);
    // On a phone, like in docs/design/club-page/3-phone.png. On a computer there is room for both on one line.
    expect(pins.map((p) => p.narrow)).toEqual([{ row: 1, side: "left" }, { row: 0, side: "left" }]);
    expect(pins.map((p) => p.wide)).toEqual([{ row: 0, side: "left" }, { row: 0, side: "left" }]);
    expect(rows).toEqual({ wide: 1, narrow: 2 });
  });

  it("cuts a long name on a small phone instead of leaving it out", () => {
    const [pin] = chart([on("2027-02-06", "Regional Science Bowl")]).pins;
    expect(pin!.narrow).toEqual({ row: 0, side: "left" });
  });

  it("never lets names touch each other, a pin or the edge, however many events there are", () => {
    const names = ["Meet", "Winter Concert", "Regional Science Bowl", "Community volunteer day downtown"];
    const days = Array.from({ length: 24 }, (_, i) => on(`${i < 8 ? 2026 : 2027}-${["09", "10", "11", "12", "01", "02", "03", "04"][Math.floor(i / 2) % 8]}-${String(3 + ((i * 11) % 25)).padStart(2, "0")}`, names[i % 4]));
    for (const count of [2, 5, 9, 24]) {
      const { pins } = chart(days.slice(0, count));
      for (const [size, width, letter, longest] of [["wide", 640, 7.4, 230], ["narrow", 248, 6.9, 150]] as const) {
        const labels = pins.flatMap((p) => {
          const place = p[size];
          if (!place) return [];
          const x = p.left * width;
          const length = Math.min(longest, p.title.length * letter, place.side === "left" ? x : width - x);
          return [{ row: place.row, x, from: place.side === "left" ? x - length : x, to: place.side === "left" ? x : x + length }];
        });
        for (const a of labels) {
          expect(a.from).toBeGreaterThanOrEqual(0);
          expect(a.to).toBeLessThanOrEqual(width);
          for (const b of labels) {
            if (a === b) continue;
            if (a.row === b.row) expect(a.to <= b.from || b.to <= a.from).toBe(true);
            // A pin runs down from its name through every line below it.
            if (a.row < b.row) expect(a.x <= b.from || a.x >= b.to).toBe(true);
          }
        }
      }
    }
  });
});

describe("stretches of the year", () => {
  it("joins a short light stretch to the busier one next to it", () => {
    const late = meeting({ weekdays: [4], start_date: "2026-09-01" });
    expect(yearStretches([meeting(), late], YEAR)).toEqual([{ from: "2026-08-12", to: "2027-05-29", hours: 3 }]);
  });
  it("keeps a break without meetings", () => {
    const fall = meeting({ end_date: "2026-11-01" });
    const spring = meeting({ start_date: "2027-03-01" });
    expect(yearStretches([fall, spring], YEAR).map((s) => [s.from, s.to])).toEqual([["2026-08-12", "2026-11-02"], ["2027-03-01", "2027-05-29"]]);
  });
});
