/** A line in the made-up practice directory. Documents with it can be read without an AI account. */
export const PRACTICE_MARKER = "Made up for testing Club Compass";

export const isPracticeText = (text: string) => text.includes(PRACTICE_MARKER);
