/** Names for the sites clubs link to most. Anything else shows its web address's name. */
const KNOWN_SITES: [host: string, name: string][] = [
  ["instagram.com", "Instagram"],
  ["facebook.com", "Facebook"],
  ["youtube.com", "YouTube"],
  ["youtu.be", "YouTube"],
  ["tiktok.com", "TikTok"],
  ["twitter.com", "X (Twitter)"],
  ["x.com", "X (Twitter)"],
  ["discord.gg", "Discord"],
  ["discord.com", "Discord"],
  ["remind.com", "Remind"],
  ["linktr.ee", "Linktree"],
  ["classroom.google.com", "Google Classroom"],
  ["schoology.com", "Schoology"],
];

/** "https://www.instagram.com/nnhskites" -> "Instagram", "https://band.us/x" -> "band.us". */
export function siteName(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url;
  }
  return KNOWN_SITES.find(([known]) => host === known || host.endsWith(`.${known}`))?.[1] ?? host;
}
