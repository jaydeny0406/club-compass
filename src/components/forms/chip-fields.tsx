// Questions whose answers are a row of buttons. Inside they are radio buttons and checkboxes, so the
// arrow keys and screen readers work as usual.
import clsx from "clsx";
import { Icon, type IconName } from "@/components/ui/icon";
import { WEEKDAYS } from "@/lib/activities/schedule";

type Question = { idPrefix: string; name: string; label: string; error?: string };

const CHIP =
  "relative flex min-h-11 cursor-pointer items-center rounded-lg border border-line bg-surface font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";

function ChipGroup({ idPrefix, name, label, error, className, style, children }: Question & { className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const id = `${idPrefix}-${name}-error`;
  return (
    <fieldset aria-describedby={error ? id : undefined} aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className={className} style={style}>
        {children}
      </div>
      {error ? (
        <p id={id} className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Pick one. `colors` puts a small square in that color in front of the answer, or the icon. */
export function ChipField({
  options,
  defaultValue,
  onChange,
  ...question
}: Question & { options: { value: string; label: string; colors?: React.CSSProperties; icon?: IconName }[]; defaultValue?: string; onChange?: (value: string) => void }) {
  return (
    <ChipGroup {...question} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} style={o.colors} className={clsx(CHIP, "gap-2 px-3.5 has-checked:border-brand has-checked:bg-brand-soft has-checked:ring-1 has-checked:ring-brand")}>
          <input type="radio" name={question.name} value={o.value} defaultChecked={o.value === defaultValue} onChange={() => onChange?.(o.value)} className="sr-only" />
          {o.icon ? <Icon name={o.icon} className="text-lg text-(--kind)" /> : o.colors ? <span aria-hidden="true" className="size-3.5 rounded-[4px] bg-(--kind)" /> : null}
          {o.label}
        </label>
      ))}
    </ChipGroup>
  );
}

/** Pick one or more days of the week. `days` says which ones there are, in this order. */
export function WeekdayField({ days, selected, onChange, ...question }: Question & { days: number[]; selected: number[]; onChange: (days: number[]) => void }) {
  return (
    <ChipGroup {...question} className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {days.map((day) => {
        const { short, long } = WEEKDAYS.find((d) => d.value === day)!;
        return (
          <label key={day} className={clsx(CHIP, "justify-center text-sm sm:text-[0.9375rem] has-checked:border-brand has-checked:bg-brand has-checked:text-white")}>
            <input
              type="checkbox"
              name={question.name}
              value={day}
              checked={selected.includes(day)}
              onChange={(e) => onChange(e.currentTarget.checked ? [...selected, day] : selected.filter((d) => d !== day))}
              aria-label={long}
              className="sr-only"
            />
            {short}
          </label>
        );
      })}
    </ChipGroup>
  );
}
