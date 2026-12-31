// Times of day are picked and stored in 5-minute steps everywhere: meeting times, events and the
// calendar (decision 011). The database enforces the same step.
export const TIME_STEP_MINUTES = 5;

export type Period = "AM" | "PM";
export type TimeParts = { hour: string; minute: string; period: Period };

/** "1" to "12", in clock order starting at 12. */
export const HOUR_CHOICES = ["12", ...Array.from({ length: 11 }, (_, i) => String(i + 1))];

/** "00", "05", … "55". */
export const MINUTE_CHOICES = Array.from({ length: 60 / TIME_STEP_MINUTES }, (_, i) => String(i * TIME_STEP_MINUTES).padStart(2, "0"));

/** True for "15:35" or "15:35:00"; false for "15:32". */
export function isOnTimeStep(time: string): boolean {
  const [, minute, second = "0"] = time.split(":");
  return Number(minute) % TIME_STEP_MINUTES === 0 && Number(second) === 0;
}

/** "15:30" or "15:30:00" -> 930 minutes after midnight */
export const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** 930 -> "15:30". The midnight at the end of a day (1440) is "00:00". */
export const timeOf = (minutes: number): string =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "15:30" -> { hour: "3", minute: "30", period: "PM" } */
export function splitTime(time: string): TimeParts {
  const [h, minute] = time.split(":") as [string, string];
  const hour = Number(h);
  return { hour: String(hour % 12 || 12), minute, period: hour >= 12 ? "PM" : "AM" };
}

/** Back to 24-hour "15:30", or "" until both an hour and a minute are chosen. */
export function joinTime({ hour, minute, period }: TimeParts): string {
  if (!hour || !minute) return "";
  const h = (Number(hour) % 12) + (period === "PM" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${minute}`;
}
