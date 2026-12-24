"use client";
import { useState, useTransition } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { CheckResult } from "./check-actions";

/** Runs one action at a time, and keeps what went wrong (or its success message) to show. */
export function useCheckAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<CheckResult | null>(null);

  function run(action: () => Promise<CheckResult>, onSuccess?: () => void) {
    setResult(null);
    startTransition(async () => {
      const outcome = await action().catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setResult(outcome);
      if (outcome.ok) onSuccess?.();
    });
  }
  return { pending, result, run };
}
