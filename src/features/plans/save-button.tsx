"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { Icon } from "@/components/ui/icon";
import { bannerButtonClass, buttonClass } from "@/components/ui/styles";
import { setSavedAction } from "./actions";

/** "Save" toggle for an activity. Updates instantly and rolls back if saving fails. */
export function SaveButton({
  schoolSlug,
  activityId,
  activityName,
  initiallySaved,
  refreshOnChange = false,
  onBanner = false,
}: {
  schoolSlug: string;
  activityId: string;
  activityName: string;
  initiallySaved: boolean;
  refreshOnChange?: boolean;
  /** On the club page's colored banner. */
  onBanner?: boolean;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initiallySaved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the button interactive after hydration
  useEffect(() => setReady(true), []);

  function toggle() {
    const next = !saved;
    setSaved(next);
    setError(null);
    startTransition(async () => {
      const res = await setSavedAction(schoolSlug, activityId, next).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (!res.ok) {
        setSaved(!next);
        setError(res.message);
      } else if (refreshOnChange) {
        router.refresh();
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        aria-pressed={saved}
        aria-label={`Save ${activityName} to Saved Activities`}
        disabled={pending}
        data-ready={ready ? "true" : undefined}
        onClick={toggle}
        className={onBanner ? bannerButtonClass("filled") : buttonClass(saved ? "primary" : "secondary", "sm")}
      >
        {onBanner ? <Icon name="star" filled={saved} /> : <span aria-hidden="true">{saved ? "★" : "☆"}</span>}
        {saved ? "Saved" : "Save"}
      </button>
      {error ? (
        <span role="alert" className={onBanner ? "mt-1 text-sm font-medium" : "text-xs text-danger"}>
          {error}
        </span>
      ) : null}
    </span>
  );
}
