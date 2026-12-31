// Small accessible form building blocks for uncontrolled forms (labels, help, errors wired up).
import clsx from "clsx";
import { inputClass } from "@/components/ui/styles";
import { RequiredTag } from "./required-tag";

type Common = { name: string; label: string; help?: string; error?: string; idPrefix: string; className?: string; required?: boolean };

function LabelText({ label, required }: Pick<Common, "label" | "required">) {
  return (
    <>
      {label}
      {required ? <RequiredTag>Required</RequiredTag> : null}
    </>
  );
}

function describedBy(id: string, help?: string, error?: string) {
  return [help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

function HelpAndError({ id, help, error }: { id: string; help?: string; error?: string }) {
  return (
    <>
      {help ? (
        <p id={`${id}-help`} className="text-sm text-ink-muted">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function TextField({
  type = "text",
  defaultValue,
  textarea,
  maxLength,
  onChange,
  ...p
}: Common & { type?: string; defaultValue?: string | null; textarea?: boolean; maxLength?: number; onChange?: (value: string) => void }) {
  const id = `${p.idPrefix}-${p.name}`;
  const props = {
    id,
    name: p.name,
    defaultValue: defaultValue ?? "",
    maxLength,
    onChange: onChange && ((e: { currentTarget: { value: string } }) => onChange(e.currentTarget.value)),
    "aria-invalid": p.error ? true : undefined,
    "aria-describedby": describedBy(id, p.help, p.error),
    className: inputClass,
  };
  return (
    <div className={clsx("space-y-1", p.className)}>
      <label htmlFor={id} className="block font-medium">
        <LabelText {...p} />
      </label>
      {textarea ? <textarea rows={3} {...props} /> : <input type={type} {...props} />}
      <HelpAndError id={id} help={p.help} error={p.error} />
    </div>
  );
}

export function SelectField({
  options,
  defaultValue,
  placeholder,
  ...p
}: Common & { options: { value: string; label: string }[]; defaultValue?: string | null; placeholder?: string }) {
  const id = `${p.idPrefix}-${p.name}`;
  return (
    <div className={clsx("space-y-1", p.className)}>
      <label htmlFor={id} className="block font-medium">
        <LabelText {...p} />
      </label>
      <select
        id={id}
        name={p.name}
        defaultValue={defaultValue ?? ""}
        aria-invalid={p.error ? true : undefined}
        aria-describedby={describedBy(id, p.help, p.error)}
        className={inputClass}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <HelpAndError id={id} help={p.help} error={p.error} />
    </div>
  );
}

export function ChoiceGroup({
  type,
  options,
  defaultValue,
  onChange,
  inline,
  ...p
}: Common & {
  type: "radio" | "checkbox";
  options: { value: string; label: string; description?: string }[];
  defaultValue?: string | string[] | null;
  onChange?: (value: string, checked: boolean) => void;
  inline?: boolean;
}) {
  const id = `${p.idPrefix}-${p.name}`;
  const selected = Array.isArray(defaultValue) ? defaultValue : defaultValue ? [defaultValue] : [];
  return (
    <fieldset className={clsx("space-y-2", p.className)} aria-describedby={describedBy(id, p.help, p.error)} aria-invalid={p.error ? true : undefined}>
      <legend className="mb-1 font-medium">
        <LabelText {...p} />
      </legend>
      <div className={clsx(inline ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2")}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-line bg-surface px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
          >
            <input
              type={type}
              name={p.name}
              value={o.value}
              defaultChecked={selected.includes(o.value)}
              onChange={onChange ? (e) => onChange(o.value, e.currentTarget.checked) : undefined}
              className="mt-1 size-4 accent-[var(--color-brand)]"
            />
            <span>
              <span className="font-medium">{o.label}</span>
              {o.description ? <span className="block text-sm text-ink-muted">{o.description}</span> : null}
            </span>
          </label>
        ))}
      </div>
      <HelpAndError id={id} help={p.help} error={p.error} />
    </fieldset>
  );
}

/** FormData -> plain object; repeated keys (checkbox groups) become arrays. */
export function formDataToObject(formData: FormData, arrayFields: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    const all = formData.getAll(key).map(String);
    out[key] = arrayFields.includes(key) ? all : all[0];
  }
  for (const key of arrayFields) out[key] ??= [];
  return out;
}
