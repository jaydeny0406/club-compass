// School sports are never added to the site, even when a school lists them in its club directory
// (decision 012). The AI marks sports too; this catches unmistakable ones it misses.

const TEAM_SPORTS =
  "baseball|basketball|bowling|badminton|cheer(?:leading)?|competitive cheer|competitive dance|cross country|diving|field hockey|flag football|football|golf|gymnastics|ice hockey|lacrosse|poms?|soccer|softball|swimming(?: (?:and|&) diving)?|swim(?: (?:and|&) dive)?|tennis|track(?: (?:and|&) field)?|volleyball|water polo|wrestling";

const SQUAD = "boys'?s?|girls'?s?|men'?s|women'?s|varsity|jv|junior varsity|freshman|frosh|sophomore|co-?ed";

// "Girls' Field Hockey", "Boys Tennis (Varsity)", "Varsity Football"
const SPORT_WITH_SQUAD = new RegExp(`^(?:(?:${SQUAD})\\s+)+(?:${TEAM_SPORTS})(?:\\s+(?:team|program))?$`, "i");
// "Field Hockey", "Track & Field Team"
const PLAIN_SPORT = new RegExp(`^(?:${TEAM_SPORTS})(?:\\s+(?:team|program))?$`, "i");

/**
 * True only for names that can't be anything but a school sport. "Table Tennis Club", "Ski Club",
 * "Intramural Basketball" and "Bass Fishing" are activities, so they are never matched.
 */
export function isSchoolSport(name: string): boolean {
  const plain = name
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\b20\d\d\s*[-\u2013/]\s*(?:20)?\d\d\b/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s*[-\u2013,:]\s*(?:varsity|jv|boys'?|girls'?).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (/\b(?:club|intramurals?|unified|fantasy|e-?sports?|society|council)\b/i.test(plain)) return false;
  return SPORT_WITH_SQUAD.test(plain) || PLAIN_SPORT.test(plain);
}
