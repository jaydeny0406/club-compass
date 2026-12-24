import "server-only";

/**
 * Practice mode: the made-up practice directory is read with saved answers, so the import can be
 * tried and tested without an AI account. Only on a developer's computer. Set
 * AI_PRACTICE_ANSWERS=off to send the practice directory to the real AI service instead.
 */
export const practiceModeEnabled = process.env.NODE_ENV !== "production" && process.env.AI_PRACTICE_ANSWERS !== "off";
