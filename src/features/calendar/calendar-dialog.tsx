import { useEffect, useRef, useState, useTransition } from "react";
import { Link } from "@/components/ui/link";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Icon, type IconName } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { ATTENDANCE_OPTIONS } from "@/lib/activities/schedule";
import { isOnDay, type CalendarItem, type OwnEvent } from "@/lib/calendar/items";
import { kindColors, kindLabel } from "@/lib/calendar/kinds";
import type { Overlap } from "@/lib/calendar/overlaps";
import { formatDay } from "@/lib/calendar/week";
import { DOUBT_TEXT, itemTime, repeatText } from "@/lib/calendar/words";
import { deleteEventAction } from "./actions";
import { EventForm, type EventStart, type SaveEvent } from "./event-form";
import { OverlapText } from "./overlap-text";

/** What the window on top of the calendar shows. */
export type DialogPage = { name: "DETAILS" | "CHANGE" | "DELETE"; item: CalendarItem } | { name: "FORM"; start: EventStart };

type Props = {
  schoolSlug: string;
  page: DialogPage;
  onPage: (page: DialogPage) => void;
  /** Everything with a time in the week that is shown, and what overlaps there. */
  items: CalendarItem[];
  overlaps: Overlap[];
  /** All of someone's own events. */
  events: OwnEvent[];
  /** The last change isn't on the calendar yet. */
  saving: boolean;
  onClose: () => void;
  onSave: SaveEvent;
  onLost: (text: string) => void;
};

const HEADING = "pr-10 text-[1.4375rem] leading-tight font-bold text-balance break-words outline-none";

export function CalendarDialog({ schoolSlug, page, onPage, items, overlaps, events, saving, onClose, onSave, onLost }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  // Someone can open an event while its last change is still being saved. Then the new version appears here.
  const item = page.name === "FORM" ? null : (items.find((i) => i.key === page.item.key) ?? page.item);
  // A club's meetings aren't in there: only its teachers change them, in its form.
  const event = events.find((e) => item?.source.type === "OWN" && e.id === item.source.id) ?? null;
  /** Its last change put it on another day, or this day is an event of its own now. */
  const isGone = item?.source.type === "OWN" && !(event && isOnDay(event, item.day));
  useEffect(() => {
    if (isGone) dialog.current?.close();
  }, [isGone]);

  const change = (event: OwnEvent, onlyDay: string | null) =>
    onPage({ name: "FORM", start: { event, onlyDay, date: onlyDay ?? event.date, start: event.start, end: event.end } });

  function content() {
    if (page.name === "FORM") return <EventForm schoolSlug={schoolSlug} start={page.start} onSave={onSave} onLost={onLost} onClose={close} />;
    if (!item) return null;
    if (page.name === "DETAILS" || !event) {
      return (
        <Details schoolSlug={schoolSlug} item={item} event={event} overlaps={overlaps.filter((o) => o.a.key === item.key || o.b.key === item.key)}>
          {event ? (
            <>
              <button type="button" disabled={saving} onClick={() => (event.weekdays.length > 0 ? onPage({ ...page, name: "CHANGE" }) : change(event, null))} className={buttonClass("primary")}>
                <Icon name="pencil" />
                {saving ? "Saving…" : "Change"}
              </button>
              <button type="button" disabled={saving} onClick={() => onPage({ ...page, name: "DELETE" })} className={buttonClass("danger")}>
                Delete
              </button>
            </>
          ) : null}
        </Details>
      );
    }
    if (page.name === "CHANGE") {
      return (
        <WhichDays title={`Change “${event.title}”`} question="It repeats every week. What do you want to change?" day={item.day} event={event} onChoose={(day) => change(event, day)} />
      );
    }
    return <DeleteEvent schoolSlug={schoolSlug} item={item} event={event} onDone={close} />;
  }

  const isForm = page.name === "FORM";
  return (
    <Dialog ref={dialog} labelledBy="event-heading" step={page.name} onClose={onClose} closeOutside={!isForm} className={isForm ? "w-154 scroll-pb-20" : "w-108"}>
      {content()}
      <DialogClose dialog={dialog} />
    </Dialog>
  );
}

function Fact({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <Icon name={icon} className="mt-0.5 text-lg text-ink-muted" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

function Details({ schoolSlug, item, event, overlaps, children }: { schoolSlug: string; item: CalendarItem; event: OwnEvent | null; overlaps: Overlap[]; children: React.ReactNode }) {
  return (
    <div className="space-y-4 p-5 sm:p-6.5">
      <div>
        <h2 id="event-heading" tabIndex={-1} className={HEADING}>
          {item.title}
        </h2>
        {item.detail ? <p className="mt-1 text-ink-muted">{item.detail}</p> : null}
      </div>
      <ul className="space-y-2">
        <Fact icon="clock">
          {formatDay(item.day)} · {itemTime(item)}
          {item.cancelled ? <b className="font-semibold text-danger"> · Cancelled</b> : null}
        </Fact>
        {event && event.weekdays.length > 0 ? <Fact icon="repeat">{repeatText(event)}</Fact> : null}
        {item.place ? <Fact icon="place">{item.place}</Fact> : null}
        <li className="flex items-center gap-2.5" style={kindColors(item.kind)}>
          <span aria-hidden="true" className="mx-0.5 size-4 rounded-[4px] bg-(--kind)" />
          {kindLabel(item.kind)}
        </li>
        {item.source.type === "CLUB" ? <Fact icon="star">{item.source.edit ? "You run this club" : "From your Saved Activities"}</Fact> : null}
        {item.attendance ? <Fact icon="person">Attendance: {ATTENDANCE_OPTIONS.find((o) => o.value === item.attendance)!.label.toLowerCase()}</Fact> : null}
      </ul>
      {item.doubts.length > 0 ? (
        <div className="space-y-1 rounded-lg bg-canvas px-3.5 py-2.5 text-[0.9375rem]">
          {item.doubts.map((doubt) => (
            <p key={doubt}>{DOUBT_TEXT[doubt]}</p>
          ))}
        </div>
      ) : null}
      {overlaps.map((o) => (
        <p key={`${o.a.key}${o.b.key}`} className="flex gap-2 rounded-lg border border-danger bg-danger-tint px-3.5 py-2.5 font-semibold text-danger">
          <Icon name="warning" className="mt-0.5 text-lg" />
          <OverlapText item={item} overlap={o} />
        </p>
      ))}
      <div className="flex flex-wrap gap-2.5 pt-1">
        {item.source.type === "CLUB" ? (
          <>
            <Link href={`/s/${schoolSlug}/${item.source.page}`} className={buttonClass("primary")}>
              Open the club’s page
            </Link>
            {item.source.edit ? (
              <Link href={`/s/${schoolSlug}/${item.source.edit}`} className={buttonClass("secondary")}>
                <Icon name="pencil" />
                Change
              </Link>
            ) : null}
          </>
        ) : null}
        {children}
      </div>
    </div>
  );
}

const CHOICE = "block w-full rounded-lg border border-line bg-surface px-4 py-3 text-left font-semibold hover:border-brand hover:bg-brand-soft disabled:opacity-60";

/** Like in Google Calendar: only this day, or all of them. */
function WhichDays({
  title,
  question,
  day,
  event,
  disabled,
  onChoose,
  children,
}: {
  title: string;
  question: string;
  day: string;
  event: OwnEvent;
  disabled?: boolean;
  onChoose: (onlyDay: string | null) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-4 p-5 sm:p-6.5">
      <h2 id="event-heading" tabIndex={-1} className={HEADING}>
        {title}
      </h2>
      <p>{question}</p>
      <div className="space-y-2.5">
        <button type="button" disabled={disabled} onClick={() => onChoose(day)} className={CHOICE}>
          Only {formatDay(day)}
        </button>
        <button type="button" disabled={disabled} onClick={() => onChoose(null)} className={CHOICE}>
          All days
          <span className="block text-sm font-normal text-ink-muted">{repeatText(event)}</span>
        </button>
      </div>
      {children}
    </div>
  );
}

function DeleteEvent({ schoolSlug, item, event, onDone }: { schoolSlug: string; item: CalendarItem; event: OwnEvent; onDone: () => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function remove(onlyDay: string | null) {
    startTransition(async () => {
      const result = await deleteEventAction(schoolSlug, event.id, onlyDay).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (result.ok) onDone();
      else setProblem(result.message ?? CONNECTION_ERROR);
    });
  }

  const title = `Delete “${event.title}”?`;
  const message = problem ? <Notice tone="danger">{problem}</Notice> : null;
  if (event.weekdays.length > 0) {
    return (
      <WhichDays title={title} question="It repeats every week. What do you want to delete?" day={item.day} event={event} disabled={pending} onChoose={remove}>
        {message}
      </WhichDays>
    );
  }
  return (
    <div className="space-y-4 p-5 sm:p-6.5">
      <h2 id="event-heading" tabIndex={-1} className={HEADING}>
        {title}
      </h2>
      <p>
        {formatDay(item.day)} · {itemTime(item)}
      </p>
      {message}
      <div className="flex gap-2.5">
        <button type="button" disabled={pending} onClick={() => remove(null)} className={buttonClass("danger")}>
          {pending ? "Deleting…" : "Delete"}
        </button>
        <button type="button" onClick={onDone} className={buttonClass("secondary")}>
          Cancel
        </button>
      </div>
    </div>
  );
}
