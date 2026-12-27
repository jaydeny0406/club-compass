// Collects the things an admin should know about one club.
import type { ImportNotice } from "./types";

export const NO_EDITOR_TEXT = "No teacher can edit this page yet. Add a school email below, or leave the page to the administrators.";

const TEXT_MAX = 400;
const QUOTE_MAX = 300;
const LIST_MAX = 20;

const short = (text: string, max: number) => {
  const tidy = text.replace(/\s+/g, " ").trim();
  return tidy.length > max ? `${tidy.slice(0, max).replace(/\s+\S*$/, "")}…` : tidy;
};

type Extra = { quote?: string; list?: string[]; id?: string; activityId?: string };

export class NoticeList {
  readonly list: ImportNotice[] = [];

  /** Something that may be wrong on the page: the admin has to look at it. */
  check(step: number, text: string, extra: Extra = {}) {
    this.add("check", step, text, extra);
  }

  /** Something that was changed or left out, and is safe to publish as it is. */
  info(step: number, text: string, extra: Extra = {}) {
    this.add("info", step, text, extra);
  }

  private add(level: ImportNotice["level"], step: number, text: string, { quote, list, id, activityId }: Extra) {
    const words = short(text, TEXT_MAX);
    if (!words || this.list.some((n) => n.text === words)) return;
    this.list.push({
      id: id ?? `n${this.list.length + 1}`,
      level,
      text: words,
      ...(quote?.trim() ? { quote: short(quote, QUOTE_MAX) } : {}),
      ...(list ? { list: list.slice(0, LIST_MAX).map((item) => short(item, QUOTE_MAX)) } : {}),
      step,
      ...(activityId ? { activityId } : {}),
      done: false,
    });
  }
}
