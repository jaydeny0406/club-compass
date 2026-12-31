"use client";
// The list of categories, or of formats: their order, names and colors.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { categoryIcon } from "@/components/activity/club-look";
import { ChipField } from "@/components/forms/chip-fields";
import { SelectField, TextField } from "@/components/forms/fields";
import { useFormAction } from "@/components/forms/use-form-action";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { ActionNotice } from "@/components/ui/action-notice";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import type { CategoryColorKey } from "@/lib/activities/catalog";
import { bringBackGroupAction, moveGroupAction, retireGroupAction, saveGroupAction, type GroupKind } from "./group-actions";
import type { CategoryGroup, Group } from "./queries";
import { useAdminAction } from "./use-admin-action";

type AnyGroup = Group & Partial<Pick<CategoryGroup, "colorKey">>;
type Open = { form: AnyGroup | null } | { takeAway: AnyGroup };

const WORDS: Record<GroupKind, { title: string; text: string; add: string; change: string; another: string }> = {
  category: {
    title: "Categories",
    text: "The name and color on a club’s card. Students can look through Explore by category.",
    add: "Add a category", change: "Change category", another: "Choose a category",
  },
  format: {
    title: "Formats",
    text: "What kind of group it is, such as a club or a competition team.",
    add: "Add a format", change: "Change format", another: "Choose a format",
  },
};

const COLOR_NAMES: Record<CategoryColorKey, string> = {
  stem: "Blue", civics: "Indigo", music: "Purple", arts: "Pink", health: "Red", culture: "Orange", writing: "Amber", academic: "Olive",
  athletics: "Green", business: "Emerald", service: "Teal", recreation: "Cyan", other: "Gray",
};
const COLORS = Object.entries(COLOR_NAMES).map(([value, label]) => ({ value, label, icon: categoryIcon(value), colors: { "--kind": `var(--color-cat-${value})` } as CSSProperties }));

const HEADING = "pr-10 text-[1.4375rem] leading-tight font-bold";
const clubsOf = ({ clubs }: Group) => (clubs === 0 ? "No clubs" : `${clubs} ${clubs === 1 ? "club" : "clubs"}`);

export function GroupEditor({ schoolSlug, kind, groups }: { schoolSlug: string; kind: GroupKind; groups: AnyGroup[] }) {
  const words = WORDS[kind];
  const [open, setOpen] = useState<Open | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { pending, note, run } = useAdminAction();
  const active = groups.filter((g) => g.isActive);
  const unused = groups.filter((g) => !g.isActive);
  const close = () => dialog.current?.close();

  // Moving a row in the list takes the focus away from its button.
  const moved = useRef<{ id: string; up: boolean } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!moved.current) return;
    const { id, up } = moved.current;
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>(`[data-group="${id}"] [data-move]:not(:disabled)`);
    [...(buttons ?? [])].find((b, _, all) => all.length === 1 || (b.dataset.move === "up") === up)?.focus();
    moved.current = null;
  }, [groups]);

  function move(id: string, up: boolean) {
    moved.current = { id, up };
    run(() => moveGroupAction(schoolSlug, kind, id, up));
  }

  return (
    <section aria-labelledby={`${kind}-title`} className={`${cardClass} p-5 sm:px-6`}>
      <h2 id={`${kind}-title`} className="text-xl font-bold">
        {words.title}
      </h2>
      <p className="text-ink-muted">{words.text}</p>
      <ActionNotice note={note} className="mt-3" />
      <ul ref={list} className="mt-3 border-t border-line">
        {active.map((g, i) => (
          <li key={g.id} data-group={g.id} className="flex flex-wrap items-center gap-x-1 border-b border-line py-1.5 sm:gap-x-2">
            {g.colorKey ? (
              <span className="mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-lg text-white" style={{ background: `var(--color-cat-${g.colorKey})` }}>
                <Icon name={categoryIcon(g.colorKey)} />
              </span>
            ) : null}
            <span className="min-w-0 grow basis-30">
              <span className="block font-semibold break-words">{g.name}</span>
              <span className="block text-sm text-ink-muted">{clubsOf(g)}</span>
            </span>
            <span className="ml-auto flex items-center sm:gap-2">
              {(["up", "down"] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  data-move={direction}
                  disabled={pending || (direction === "up" ? i === 0 : i === active.length - 1)}
                  onClick={() => move(g.id, direction === "up")}
                  className="grid h-10 w-8 place-items-center rounded-lg text-lg text-brand hover:bg-brand-soft disabled:opacity-30 sm:w-10"
                >
                  <Icon name="right" className={direction === "up" ? "-rotate-90" : "rotate-90"} />
                  <span className="sr-only">
                    Move {g.name} {direction}
                  </span>
                </button>
              ))}
              <button type="button" onClick={() => setOpen({ form: g })} className={buttonClass("ghost", "sm", "max-sm:px-2")}>
                Change <span className="sr-only">{g.name}</span>
              </button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setOpen({ form: null })} className={buttonClass("secondary", "md", "mt-4")}>
        <Icon name="plus" className="text-lg" />
        {words.add}
      </button>

      {unused.length > 0 ? (
        <div className="mt-6">
          <h3 className="font-semibold">Not used anymore</h3>
          <ul className="mt-1">
            {unused.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-1">
                <span className="min-w-0 break-words text-ink-muted">{g.name}</span>
                <button type="button" disabled={pending} onClick={() => run(() => bringBackGroupAction(schoolSlug, kind, g.id))} className={buttonClass("ghost", "sm")}>
                  Bring back <span className="sr-only">{g.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {open ? (
        <Dialog ref={dialog} labelledBy="group-heading" step={"form" in open ? "form" : "takeAway"} onClose={() => setOpen(null)} className="w-154">
          {"form" in open ? (
            <GroupForm schoolSlug={schoolSlug} kind={kind} group={open.form} canTakeAway={active.length > 1} onTakeAway={(g) => setOpen({ takeAway: g })} onDone={close} />
          ) : (
            <TakeAwayForm schoolSlug={schoolSlug} kind={kind} group={open.takeAway} others={active.filter((g) => g.id !== open.takeAway.id)} onDone={close} />
          )}
          <DialogClose dialog={dialog} />
        </Dialog>
      ) : null}
    </section>
  );
}

function GroupForm({
  schoolSlug,
  kind,
  group,
  canTakeAway,
  onTakeAway,
  onDone,
}: {
  schoolSlug: string;
  kind: GroupKind;
  group: AnyGroup | null;
  canTakeAway: boolean;
  onTakeAway: (group: AnyGroup) => void;
  onDone: () => void;
}) {
  const { form, submit, pending, message, errors } = useFormAction((answers) => saveGroupAction(schoolSlug, kind, group?.id ?? null, answers), onDone);
  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="group-heading" className={HEADING}>
        {group ? WORDS[kind].change : WORDS[kind].add}
      </h2>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <TextField idPrefix="group" name="name" label="Name" maxLength={60} defaultValue={group?.name} error={errors.name} />
      {kind === "category" ? <ChipField idPrefix="group" name="color_key" label="Color and symbol" options={COLORS} defaultValue={group?.colorKey} error={errors.color_key} /> : null}
      <div className="flex gap-2.5 pt-1">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} className={buttonClass("secondary")}>
          Cancel
        </button>
        {group && canTakeAway ? (
          <button type="button" disabled={pending} onClick={() => onTakeAway(group)} className={buttonClass("danger", "md", "ml-auto")}>
            Take away
          </button>
        ) : null}
      </div>
    </form>
  );
}

function TakeAwayForm({ schoolSlug, kind, group, others, onDone }: { schoolSlug: string; kind: GroupKind; group: AnyGroup; others: AnyGroup[]; onDone: () => void }) {
  const { form, submit, pending, message, errors } = useFormAction((answers) => {
    const moveTo = String(answers.get("move_to") ?? "");
    if (group.clubs > 0 && !moveTo) return Promise.resolve({ ok: false as const, errors: { move_to: "Choose where its clubs go." } });
    return retireGroupAction(schoolSlug, kind, group.id, moveTo || null);
  }, onDone);
  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="group-heading" tabIndex={-1} className={`${HEADING} break-words outline-none`}>
        Take away “{group.name}”?
      </h2>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <p className="text-ink-muted">Clubs can’t choose it anymore. You can bring it back later.</p>
      {group.clubs > 0 ? (
        <SelectField
          idPrefix="group"
          name="move_to"
          label={group.clubs === 1 ? "Where does its club go?" : `Where do its ${group.clubs} clubs go?`}
          placeholder={WORDS[kind].another}
          options={others.map((o) => ({ value: o.id, label: o.name }))}
          error={errors.move_to}
        />
      ) : null}
      <div className="flex gap-2.5 pt-1">
        <button type="submit" disabled={pending} className={buttonClass("danger")}>
          {pending ? "Saving…" : "Take away"}
        </button>
        <button type="button" onClick={onDone} className={buttonClass("secondary")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
