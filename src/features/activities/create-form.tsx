"use client";
import { useActionState } from "react";
import { createActivityAction, type CreateActivityState } from "./actions";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { Notice } from "@/components/ui/notice";

type Option = { id: string; name: string };

export function CreateActivityForm({
  schoolSlug,
  activityTypes,
  categories,
}: {
  schoolSlug: string;
  activityTypes: Option[];
  categories: Option[];
}) {
  const [state, action, pending] = useActionState<CreateActivityState, FormData>(
    createActivityAction.bind(null, schoolSlug),
    {},
  );
  const err = state.errors ?? {};
  const field = (name: string) => ({
    id: `new-${name}`,
    name,
    "aria-invalid": err[name] ? true : undefined,
    "aria-describedby": err[name] ? `new-${name}-error` : undefined,
  });
  const errorText = (name: string) =>
    err[name] ? (
      <p id={`new-${name}-error`} className="text-sm font-medium text-danger">
        {err[name]}
      </p>
    ) : null;

  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? <Notice tone="danger">{state.message}</Notice> : null}
      <div className="space-y-1">
        <label htmlFor="new-name" className="block font-medium">
          Official activity name
        </label>
        <input type="text" maxLength={120} required className={inputClass} {...field("name")} />
        {errorText("name")}
      </div>
      <div className="space-y-1">
        <label htmlFor="new-activity_type_id" className="block font-medium">
          Type of activity
        </label>
        <select required className={inputClass} defaultValue="" {...field("activity_type_id")}>
          <option value="">Choose…</option>
          {activityTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {errorText("activity_type_id")}
      </div>
      <div className="space-y-1">
        <label htmlFor="new-primary_category_id" className="block font-medium">
          Main category
        </label>
        <select required className={inputClass} defaultValue="" {...field("primary_category_id")}>
          <option value="">Choose…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {errorText("primary_category_id")}
      </div>
      <button type="submit" disabled={pending} className={buttonClass("primary")}>
        {pending ? "Creating…" : "Create draft and continue"}
      </button>
    </form>
  );
}
