import { render, screen, within } from "@testing-library/react";
import { ActivityCard } from "@/components/activity/activity-card";
import { JoinCard } from "@/components/activity/join-card";
import { ActivityProfileView } from "@/components/activity/profile-view";
import { siteName } from "@/lib/activities/links";
import { initials } from "@/lib/activities/people";
import type { ActivityRecord } from "@/lib/activities/records";
import { TIME_ZONE, TODAY, event, fullClub, meeting, sparseClub } from "./club-record";

const show = (record: ActivityRecord, today = TODAY) => render(<ActivityProfileView record={record} timeZone={TIME_ZONE} today={today} interest={<button>I’m interested</button>} />);
const sections = () => screen.getAllByRole("region").map((r) => within(r).getAllByRole("heading")[0]!.textContent);
const section = (name: string) => screen.getByRole("region", { name });

describe("the club page", () => {
  it("shows everything a club filled in, each in its own section", () => {
    show(fullClub());
    expect(screen.getByRole("heading", { level: 1, name: "Science Olympiad" })).toBeInTheDocument();
    const list = (name: string) => within(screen.getByRole("list", { name })).getAllByRole("listitem").map((li) => li.textContent);
    expect(list("Format and categories")).toEqual(["Competition Team", "STEM"]);
    expect(list("Style")).toEqual(["Competitive", "Academic", "Individual and team"]);
    expect(list("Keywords")).toEqual(["#science", "#engineering"]);
    expect(sections()).toEqual(["About Our Club", "Upcoming events", "The school year at a glance", "Can I join?", "Meeting details", "Club leadership and website"]);

    expect(section("About Our Club")).toHaveTextContent("Quick announcements, then event partners split up.");
    expect(within(section("About Our Club")).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["~45About 45 members", "8 big events a year", "No service hours"]);

    const details = section("Meeting details");
    expect(details).toHaveTextContent("Team practiceTuesdays, 3:30–5:00 PMRoom 214 · Sep 8 – Apr 24");
    expect(details).toHaveTextContent("Build sessions (optional)Thursdays, 3:30–5:30 PMJan 7 – Apr 22Times are approximate.");
    expect(details).toHaveTextContent("Time commitment 1.5–3.5 hours a week");

    const events = section("Upcoming events");
    expect(within(events).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Regional tournament", "State tournament"]);
    expect(events).toHaveTextContent("7:00 AM–5:00 PMNaperville Central HS");

    const leaders = section("Club leadership and website");
    expect(leaders).toHaveTextContent("Ms. Patel · Head sponsor");
    expect(within(leaders).getByRole("link", { name: "sponsor@school.test" })).toHaveAttribute("href", "mailto:sponsor@school.test");
    expect(within(leaders).getByRole("link", { name: /^Instagram/ })).toHaveAttribute("href", "https://www.instagram.com/example");
  });

  it("leaves out what a club didn't answer", () => {
    show(sparseClub());
    expect(sections()).toEqual(["About Our Club", "The school year at a glance", "Can I join?", "Meeting details"]);
    expect(screen.getByRole("article")).not.toHaveTextContent(/not provided|undefined|null|NaN/i);
    expect(screen.queryByRole("list", { name: "Keywords" })).not.toBeInTheDocument();
    expect(section("Can I join?")).toHaveTextContent("Ask the sponsorThe club hasn't said when new members can join.");
  });

  it("says that it is last year's, until someone checks it", () => {
    const old = { carried_over_at: "2026-08-01T12:00:00Z" };
    const card = (record: ActivityRecord) => render(<ActivityCard record={record} schoolSlug="north" timeZone={TIME_ZONE} today={TODAY} />);
    const page = show(sparseClub(old));
    expect(screen.getByRole("article")).toHaveTextContent("Not checked yet for 2026-2027");
    page.unmount();
    const onCard = card(sparseClub(old));
    expect(screen.getByRole("article")).toHaveTextContent("Last year’s information");
    onCard.unmount();
    const checked = sparseClub({ ...old, last_verified_at: "2026-08-20T12:00:00Z" });
    show(checked);
    card(checked);
    expect(screen.queryByText(/Not checked yet|Last year’s/)).not.toBeInTheDocument();
  });

  it("has no chart without hours to show, and says when there are no meeting times", () => {
    show(sparseClub({}, { meetings: [], events: [event()] }));
    expect(sections()).toEqual(["About Our Club", "Upcoming events", "Can I join?", "Meeting details"]);
    expect(section("Meeting details")).toHaveTextContent("No meeting times yet.");
  });

  it("writes one answer as a full sentence, and several as numbers", () => {
    const { unmount } = show(sparseClub({ service_hours: "YES" }));
    expect(section("About Our Club")).toHaveTextContent("Yes students can earn service hours");
    unmount();
    show(sparseClub({ service_hours: "YES", approx_participants: 1, major_events_per_year: 0 }));
    expect(within(section("About Our Club")).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["~1About 1 member", "No big events a year", "Yes service hours"]);
  });

  it("names a meeting's season or how often it is", () => {
    show(sparseClub({}, { meetings: [meeting({ id: "m1", season: "FALL" }), meeting({ id: "m2", weekdays: [4] })] }));
    const rows = within(screen.getByRole("list", { name: "Meeting times" })).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual(["Tuesdays, 3:30–5:00 PMFall", "Thursdays, 3:30–5:00 PMEvery week"]);
  });
});

describe("the join box", () => {
  const box = (profile: Partial<ActivityRecord["profile"]>, interest?: React.ReactNode, today = TODAY) => {
    render(<JoinCard record={fullClub({ join_window_note: null, ...profile })} timeZone={TIME_ZONE} today={today} interest={interest} />);
    return section("Can I join?");
  };

  it("has an email button instead of a sign-up when the club is closed", () => {
    const closed = box({});
    expect(closed).toHaveTextContent("Closed for this seasonHow to joinTryoutSign-up deadlineSep 18, 2026Join in October?No");
    expect(within(closed).getAllByRole("link").map((l) => l.textContent)).toEqual(["Email Ms. Patel"]);
  });

  it("says until when students could join in October", () => {
    expect(box({ join_window_end: "2026-10-09" })).toHaveTextContent("Join in October?Until Oct 9");
  });

  it("has the club's own sign-up form while it is open", () => {
    const open = box({ join_window_end: "2027-01-15" }, <button>I’m interested</button>);
    expect(open).toHaveTextContent("Open nowHow to joinTryoutSign-up deadlineJan 15, 2027Join in October?Yes");
    expect(within(open).getByRole("link")).toHaveAttribute("href", "https://forms.example.com/join");
  });

  it("explains the answer, unless the club did that in its own words", () => {
    const rolling = { join_any_time: "YES", join_window_end: null } as const;
    expect(box(rolling)).toHaveTextContent("New members can join at any point in the year.");
  });
  it("shows the club's own words instead", () => {
    const own = box({ join_any_time: "YES", join_window_end: null, join_window_note: "Just come to any meeting." });
    expect(own).toHaveTextContent("Just come to any meeting.");
    expect(own).not.toHaveTextContent("New members can join at any point in the year.");
  });

  it("says so when the school year is over", () => {
    expect(box({ join_any_time: "YES", join_window_end: null }, undefined, "2027-06-10")).toHaveTextContent("Closed for this season");
    expect(section("Can I join?")).toHaveTextContent("This school year has ended.");
  });
});

describe("small labels", () => {
  it("makes initials from any kind of name", () => {
    expect(["Ms. Patel", "Avery Stone", "Priya S.", "Cher", "Anna Maria de la Cruz (she/her)", "Élodie Öz", "42"].map(initials)).toEqual(["MP", "AS", "PS", "C", "AC", "ÉÖ", ""]);
  });
  it("names the site a link goes to", () => {
    const sites = ["https://www.instagram.com/x", "https://m.youtube.com/@x", "https://band.us/n/1", "https://notinstagram.com/x", "not a link"];
    expect(sites.map(siteName)).toEqual(["Instagram", "YouTube", "band.us", "notinstagram.com", "not a link"]);
  });
});
