// Validation for the "I'm interested" form. The database checks the same rules once more.
import { z } from "zod";

export const GRADE_OPTIONS = ["9", "10", "11", "12"].map((grade) => ({ value: grade, label: grade }));
export const NEW_MEMBER_OPTIONS = [
  { value: "yes", label: "Yes, I’m new" },
  { value: "no", label: "No, I’m returning" },
];

/** One line of text: no line breaks or invisible control characters, and single spaces. */
const oneLine = (v: unknown) => (typeof v === "string" ? v.replace(/[\s\p{Cc}]+/gu, " ").trim() : "");

export const interestSchema = z.object({
  name: z.preprocess(oneLine, z.string().min(1, "Enter your name.").max(100, "Keep this under 100 characters.")),
  grade: z.preprocess(oneLine, z.enum(["9", "10", "11", "12"], "Choose your grade.")).transform(Number),
  is_new: z.preprocess(oneLine, z.enum(["yes", "no"], "Choose one.")).transform((v) => v === "yes"),
  student_number: z.preprocess(
    (v) => oneLine(v).replaceAll(" ", ""),
    z.string().min(1, "Enter your student ID number.").regex(/^[0-9A-Za-z-]{3,20}$/, "Check your student ID number."),
  ),
});
