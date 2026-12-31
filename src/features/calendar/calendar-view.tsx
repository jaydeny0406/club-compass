"use client";
import { useEffect, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Link } from "@/components/ui/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { buildWeek, firstDayFrom, isOnDay, missingFromCalendar, type CalendarData, type CalendarItem, type OwnEvent } from "@/lib/calendar/items";
import { EVENT_KINDS, kindColors } from "@/lib/calendar/kinds";
import { findOverlaps, groupOverlaps, type OverlapGroup } from "@/lib/calendar/overlaps";
import { formatWeek, weekDays, weekFromAddress, weekStart } from "@/lib/calendar/week";
import { keepTogether, overlapHeading, overlapSentence } from "@/lib/calendar/words";
import { timeOf } from "@/lib/dates/time-step";
import { addDays, todayInZone } from "@/lib/dates/zoned";
import { saveCalendarSettingsAction, type SaveEventResult } from "./actions";
import { CalendarDialog, type DialogPage } from "./calendar-dialog";
import type { SavedDays } from "./event-form";
import type { CalendarSettings } from "./queries";
import { WeekGrid } from "./week-grid";
import { WeekList, scrollToDay } from "./week-list";

type Props = {
  schoolSlug: string;
  /** Teachers and administrators also see the clubs they run. */
  isStudent: boolean;
  timeZone: string;
  /** At the school, when the page was made. */
  today: string;
  data: CalendarData;
  settings: CalendarSettings;
};

const DAY = 24 * 60;

function onReturn(check: () => void) {
  document.addEventListener("visibilitychange", check);
  return () => document.removeEventListener("visibilitychange", check);
}

/** Someone's own calendar, one week at a time. */
export function CalendarView({ schoolSlug, isStudent, timeZone, today: todayAtLoad, data, settings: savedSettings }: Props) {
  // Also right on a laptop that was closed yesterday with this page open.
  const today = useSyncExternalStore(onReturn, () => todayInZone(timeZone), () => todayAtLoad);
  const sunday = weekFromAddress(useSearchParams().get("week"), today);
  const [page, setPage] = useState<DialogPage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Ticking something shows at once, and goes back if it can't be saved.
  const [settings, showSettings] = useOptimistic(savedSettings);
  const [, startTransition] = useTransition();
  /** Until the calendar shows what was just saved. The new page comes a moment after the answer. */
  const [sending, startSending] = useTransition();
  /** The events from before that, when someone went to another week meanwhile. Then Next shows them again until it has loaded the page once more. */
  const [oldEvents, setOldEvents] = useState<OwnEvent[] | null>(null);
  const saving = sending || oldEvents === data.events;
  /** What was saved last, and in which week that was, until the calendar has gone to its day. */
  const saved = useRef<{ week: string; days: SavedDays } | null>(null);
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the buttons interactive after hydration
  useEffect(() => setReady(true), []);

  const clubs = data.clubs.filter((c) => !settings.hiddenClubs.includes(c.id));
  const days = buildWeek(sunday, { ...data, clubs, schoolHours: settings.showSchool ? data.schoolHours : [] });
  const overlaps = days.map(findOverlaps);
  const groups = groupOverlaps(overlaps.flat());
  const missing = missingFromCalendar(clubs);

  /** The week is in the address, so it stays after a reload. Back leaves the calendar at once. */
  function goTo(day: string) {
    if (sending) setOldEvents(data.events);
    const week = weekStart(day);
    window.history.replaceState(null, "", week === weekStart(today) ? window.location.pathname : `?week=${week}`);
  }

  /** Goes to a day, once its week is there. */
  const nextDay = useRef<Parameters<typeof scrollToDay> | null>(null);
  function goToDay(...day: Parameters<typeof scrollToDay>) {
    if (weekStart(day[0]) === sunday) return scrollToDay(...day);
    nextDay.current = day;
    goTo(day[0]);
  }
  useEffect(() => {
    if (nextDay.current) scrollToDay(...nextDay.current);
    nextDay.current = null;
  }, [sunday]);

  function change(next: CalendarSettings) {
    setProblem(null);
    startTransition(async () => {
      showSettings(next);
      const result = await saveCalendarSettingsAction(schoolSlug, next).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (!result.ok) setProblem(result.message ?? CONNECTION_ERROR);
    });
  }
  const toggleClub = (id: string) =>
    // Clubs that aren't saved anymore are forgotten here too.
    change({ ...settings, hiddenClubs: data.clubs.map((c) => c.id).filter((c) => (c === id) !== settings.hiddenClubs.includes(c)) });

  function open(item: CalendarItem) {
    setProblem(null);
    setPage({ name: "DETAILS", item });
  }
  function add(date: string, minute?: number) {
    setProblem(null);
    const [start, end] = minute === undefined ? ["", ""] : [timeOf(minute), timeOf(Math.min(minute + 60, DAY))];
    setPage({ name: "FORM", start: { event: null, onlyDay: null, date, start, end } });
  }
  async function save(send: () => Promise<SaveEventResult>): Promise<SaveEventResult> {
    // Not with an async function: then the arrows to other weeks would wait for the answer too.
    const sent = new Promise<SaveEventResult>((resolve) => startSending(() => resolve(send())));
    const result = await sent.catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
    if (result.ok) saved.current = { week: sunday, days: result.days };
    // No new page is coming.
    else setOldEvents(null);
    return result;
  }
  useEffect(() => {
    // Not before the new page is there. With another address, Next would throw it away and load it again.
    if (saving || !saved.current) return;
    const { week, days } = saved.current;
    saved.current = null;
    // Someone who went to another week in the meantime stays there.
    if (week === sunday) goToDay(weekDays(sunday).find((day) => isOnDay(days, day)) ?? firstDayFrom(days.date, days.weekdays, days.skipped), "nearest");
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="mr-auto">
          <h1 className="text-3xl font-bold tracking-tight">My Calendar</h1>
          <p className="flex items-center gap-1.5 text-ink-muted">
            <Icon name="lock" />
            Only you can see this.
          </p>
        </div>
        <div className="order-last flex w-full items-center gap-2 lg:order-none lg:w-auto">
          <button type="button" onClick={() => goToDay(today, "start")} className={buttonClass("secondary")}>
            Today
          </button>
          <button type="button" onClick={() => goTo(addDays(sunday, -7))} className={buttonClass("secondary", "md", "w-11 px-0")}>
            <Icon name="left" className="text-lg" />
            <span className="sr-only">Week before</span>
          </button>
          <p aria-live="polite" className="flex-1 px-1 text-center text-lg leading-tight font-semibold text-balance lg:min-w-42 lg:text-[1.1875rem] lg:whitespace-nowrap">
            {formatWeek(sunday)}
          </p>
          <button type="button" onClick={() => goTo(addDays(sunday, 7))} className={buttonClass("secondary", "md", "w-11 px-0")}>
            <Icon name="right" className="text-lg" />
            <span className="sr-only">Week after</span>
          </button>
        </div>
        <button type="button" data-ready={ready ? "true" : undefined} onClick={() => add(weekDays(sunday).includes(today) ? today : sunday)} className={buttonClass("primary")}>
          <Icon name="plus" className="text-lg" />
          Add event
        </button>
      </div>

      <div aria-live="polite">{groups.length > 0 ? <OverlapWarning groups={groups} /> : null}</div>
      {problem ? <Notice tone="danger">{problem}</Notice> : null}

      {data.schoolHours.length > 0 || data.clubs.length > 0 ? (
        <div role="group" aria-labelledby="show" className="flex flex-wrap items-center gap-2">
          <span id="show" className="mr-1 font-semibold">
            Show:
          </span>
          {data.schoolHours.length > 0 ? (
            <Toggle label="School" color="accent-slate-500" checked={settings.showSchool} onChange={() => change({ ...settings, showSchool: !settings.showSchool })} />
          ) : null}
          {data.clubs.map((c) => (
            <Toggle key={c.id} label={c.name} color="accent-cat-stem" checked={!settings.hiddenClubs.includes(c.id)} onChange={() => toggleClub(c.id)} />
          ))}
        </div>
      ) : null}

      {data.events.length === 0 && data.clubs.length === 0 ? (
        <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
          <p className="max-w-prose">
            <b className="font-semibold">Nothing here yet.</b>{" "}
            {isStudent
              ? "Add what you already do, such as work or practice. Clubs you save show up here by themselves."
              : "Add what you have planned. The clubs you run or save show up here by themselves."}
          </p>
          <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("secondary", "sm")}>
            Explore activities
          </Link>
        </div>
      ) : null}

      <WeekGrid days={days} overlaps={overlaps} today={today} onOpen={open} onAdd={add} />
      <WeekList days={days} overlaps={overlaps} today={today} onOpen={open} />

      <ul aria-label="What the colors mean" className="flex flex-wrap gap-x-4.5 gap-y-1.5 px-0.5 text-sm text-ink-muted">
        <li className="flex items-center gap-1.5">
          <Icon name="star" filled className="text-cat-stem" />
          {isStudent ? "From your Saved Activities" : "Clubs you run or saved"}
        </li>
        {EVENT_KINDS.map((k) => (
          <li key={k.value} className="flex items-center gap-1.5" style={kindColors(k.value)}>
            <span aria-hidden="true" className="size-3.5 rounded-[4px] border-l-4 border-(--kind) bg-(--kind-soft)" />
            {k.label}
          </li>
        ))}
      </ul>

      {missing.length > 0 ? (
        <p className="px-0.5 text-ink-muted">
          <b className="font-semibold text-ink">Not on your calendar:</b>{" "}
          {missing.map((club, i) => (
            <span key={club.page}>
              {i === 0 ? "" : i === missing.length - 1 ? " and " : ", "}
              <Link href={`/s/${schoolSlug}/${club.page}`} className="font-medium text-brand underline underline-offset-2 hover:no-underline">
                {club.name}
              </Link>
              {club.partly ? " (some meetings)" : ""}
            </span>
          ))}
          . {!isStudent ? "No fixed meeting times yet." : missing.length === 1 ? "Its meeting times vary, so check with the club." : "Their meeting times vary, so check with the clubs."}
        </p>
      ) : null}

      {page ? (
        <CalendarDialog
          schoolSlug={schoolSlug}
          page={page}
          onPage={setPage}
          items={days.flatMap((d) => d.items)}
          overlaps={overlaps.flat()}
          events={data.events}
          saving={saving}
          onClose={() => setPage(null)}
          onSave={save}
          onLost={setProblem}
        />
      ) : null}
    </div>
  );
}

function OverlapWarning({ groups }: { groups: OverlapGroup[] }) {
  return (
    <section
      aria-labelledby="overlaps"
      className={clsx("flex gap-3.5 rounded-[var(--radius-card)] border-[1.5px] border-danger bg-danger-tint px-4 py-3.5 sm:px-4.5", !groups.some((g) => g.sure) && "border-dashed")}
    >
      <span aria-hidden="true" className="grid size-8.5 shrink-0 place-items-center rounded-full bg-danger text-lg text-white">
        <Icon name="warning" />
      </span>
      <div className="min-w-0">
        <h2 id="overlaps" className="text-[1.0625rem] font-bold text-danger">
          {overlapHeading(groups)}
        </h2>
        <ul>
          {groups.map((group) => {
            const { when, what } = overlapSentence(group);
            return (
              <li key={`${group.day}${group.start}${group.sure}${group.items[0]!.key}`} className="break-words">
                <b className="font-semibold">{keepTogether(when)}:</b> {what}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Toggle({ label, color, checked, onChange }: { label: string; color: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3.5 pl-2.5 text-[0.9375rem] font-medium not-has-checked:text-ink-muted hover:bg-brand-soft">
      <input type="checkbox" checked={checked} onChange={onChange} className={`size-4.5 ${color}`} />
      {label}
    </label>
  );
}
