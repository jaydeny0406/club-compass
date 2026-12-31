// Emails that an administrator sends from their own mailbox. The site only writes them: one click opens
// the finished email in Gmail or in the computer's own email app.
import { listWords } from "@/lib/activities/schedule";

export type Message = { subject: string; body: string };
/** Several people are in "BCC", so that nobody sees the others' addresses. */
export type Recipients = { to: string[]; bcc?: string[] };

const letter = (...paragraphs: (string | false)[]) => ["Hello,", ...paragraphs.filter((p) => p !== false)].join("\n\n");
const thanks = (sender: string) => `It only takes a few minutes. Thank you!\n${sender}`;

function clubsLine(clubs: string[]): string {
  return clubs.length > 3 ? `You can edit the pages of these clubs:\n${clubs.map((c) => `- ${c}`).join("\n")}` : `You can edit the page of ${listWords(clubs)}.`;
}

/** For one teacher who hasn't signed in yet, with their private link. */
export function invitationMessage({ school, clubs, link, until, sender }: { school: string; clubs: string[]; link: string; until: string; sender: string }): Message {
  return {
    subject: "Your club page on Club Compass",
    body: letter(
      `Students at ${school} find clubs and activities on our website Club Compass. ${clubsLine(clubs)}`,
      `Open this link and sign in with your school Google account:\n${link}`,
      `The link is only for you, and it works until ${until}. Please check what is on the page, and add what is missing.`,
      thanks(sender),
    ),
  };
}

/** For everyone who hasn't signed in yet. They all get the same link, so it isn't a private one. */
export function signInMessage({ school, link, sender }: { school: string; link: string; sender: string }): Message {
  return {
    subject: "Your club page on Club Compass",
    body: letter(
      `Students at ${school} find clubs and activities on our website Club Compass. You can edit the page of your club, but you haven’t signed in yet.`,
      `Open this link and sign in with your school Google account:\n${link}`,
      "You will see your clubs right away. Please check what is on their pages, and add what is missing.",
      thanks(sender),
    ),
  };
}

/** For the teachers of clubs that nobody has checked this year. `club` is null when it goes to all of them. */
export function reminderMessage({ club, year, link, sender }: { club: string | null; year: string; link: string; sender: string }): Message {
  return {
    subject: club ? `Please check the page of ${club} on Club Compass` : "Please check your club page on Club Compass",
    body: letter(
      club
        ? `Students can see the page of ${club} on Club Compass, but nobody has checked it yet for ${year}.`
        : `Students can see the page of your club on Club Compass, but nobody has checked it yet for ${year}.`,
      `Please look through it, and change what is different now. When everything is right, press “Everything is up to date”:\n${link}`,
      thanks(sender),
    ),
  };
}

const query = (parts: Record<string, string>) =>
  Object.entries(parts)
    .filter(([, value]) => value !== "")
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join("&");
const addresses = (emails: string[] = []) => emails.join(",");

// Longer links are cut off, or don't open at all.
const LONGEST_GMAIL = 7500;
const LONGEST_MAILTO = 1900;
const ifShort = (link: string, longest: number) => (link.length <= longest ? link : null);

/** Opens a finished email in Gmail. Null when it is too long for a link. */
export function gmailLink({ to, bcc }: Recipients, { subject, body }: Message): string | null {
  return ifShort(`https://mail.google.com/mail/?${query({ view: "cm", fs: "1", to: addresses(to), bcc: addresses(bcc), su: subject, body })}`, LONGEST_GMAIL);
}

/** Opens it in the computer's own email app. Null when it is too long for a link. */
export function mailtoLink({ to, bcc }: Recipients, { subject, body }: Message): string | null {
  const who = to.map((email) => encodeURIComponent(email).replace("%40", "@")).join(",");
  return ifShort(`mailto:${who}?${query({ bcc: addresses(bcc), subject, body: body.replace(/\n/g, "\r\n") })}`, LONGEST_MAILTO);
}
