// The answer format sent with a request, made from the zod schemas in lib/import/reading-schema.ts.
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/** zod gives every whole number a technical range, and the SDK writes it into the description. */
const RANGE_NOTE = /\s*\{minimum: -?\d+, maximum: \d+\}/g;

export function answerFormat(schema: z.ZodType) {
  const { type, schema: full } = betaZodOutputFormat(schema);
  const withoutNoise = JSON.parse(JSON.stringify(full), (key, value) =>
    key === "description" && typeof value === "string" ? value.replace(RANGE_NOTE, "").trim() || undefined : value,
  ) as Record<string, unknown>;
  return { type, schema: withoutNoise };
}
