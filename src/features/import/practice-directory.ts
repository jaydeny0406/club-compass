// A made-up club directory, for trying the import on a developer's computer without an AI account
// and for the tests. `lines` is what the document says; `reading` is what a good AI reading of it
// looks like. No real clubs or people: the four "@naperville203.org" test accounts come from
// scripts/local-test-accounts.mjs. scripts/make-practice-directory.mjs turns this into sample files.
import type { ClubReading } from "../../lib/import/reading-schema";

export const PRACTICE_TITLE = "Practice Club Directory 2026-2027";

export type PracticeClub = {
  heading: string;
  /** SPORT and LISTED_ONLY entries are left out by the import, OTHER isn't a club. */
  kind: "CLUB" | "SPORT" | "LISTED_ONLY" | "OTHER";
  /** "[words](address)" is a link behind words, "- " a bullet. */
  lines: string[];
  reading?: Partial<ClubReading>;
};

export const PRACTICE_CLUBS: PracticeClub[] = [
  {
    heading: "Bands",
    kind: "CLUB",
    lines: [
      "Directors: Ms. Patel (sponsor@naperville203.org) and Mr. Rivera (coach@naperville203.org)",
      "The band program has three groups. Together they play at concerts, home games and town parades.",
      "Concert Band is a class that meets during the school day.",
      "Jazz Band rehearses Mondays and Thursdays from 7:00 to 7:50 AM in Room 120.",
      "Pep Band rehearses Wednesdays from 3:15 to 4:15 PM in the fall and plays at home football and basketball games.",
      "How to join: Sign up for Concert Band as a course. Jazz Band holds auditions every September. Pep Band is open to anyone in Concert Band.",
      "Winter Concert: Thursday, December 10, 2026, 7:00 PM, Main Auditorium",
      "Spring Concert: Thursday, May 13, 2027, 7:00 PM, Main Auditorium",
      "Travel: Every other year the bands take a four-day trip in March.",
      "Dues: A $40 uniform fee for Pep Band and Concert Band.",
    ],
    reading: {
      group_names: ["Concert Band", "Jazz Band", "Pep Band"],
      summary: "The band program has three groups. Together they play at concerts, home games and town parades.",
      what_we_do: "- Concert Band is a class that meets during the school day.\n- Pep Band plays at home football and basketball games.",
      format: "PERFORMING_ARTS",
      main_category: "ARTS",
      individual_or_team: "TEAM",
      style: ["CREATIVE"],
      teachers: [
        { name: "Ms. Patel", email: "sponsor@naperville203.org", title: "Director" },
        { name: "Mr. Rivera", email: "coach@naperville203.org", title: "Director" },
      ],
      meetings: [
        {
          name: "Jazz Band", how_often: "WEEKLY", days: ["MON", "THU"], weeks_of_month: [], start_time: "07:00", end_time: "07:50", place: "Room 120", note: "",
          words: "Jazz Band rehearses Mondays and Thursdays from 7:00 to 7:50 AM in Room 120.", season: "NOT_STATED",
        },
        {
          name: "Pep Band", how_often: "WEEKLY", days: ["WED"], weeks_of_month: [], start_time: "15:15", end_time: "16:15", place: "", note: "",
          words: "Pep Band rehearses Wednesdays from 3:15 to 4:15 PM in the fall", season: "FALL",
        },
      ],
      dates: [
        {
          title: "Winter Concert", kind: "CONCERT", month: 12, day: 10, year: "2026", weekday: "THU", last_month: 0, last_day: 0, start_time: "19:00", end_time: "",
          place: "Main Auditorium", note: "", words: "Winter Concert: Thursday, December 10, 2026, 7:00 PM, Main Auditorium", confirmed: "YES",
        },
        {
          title: "Spring Concert", kind: "CONCERT", month: 5, day: 13, year: "2027", weekday: "THU", last_month: 0, last_day: 0, start_time: "19:00", end_time: "",
          place: "Main Auditorium", note: "", words: "Spring Concert: Thursday, May 13, 2027, 7:00 PM, Main Auditorium", confirmed: "YES",
        },
      ],
      how_to_join: "COURSE_BASED",
      join_note: "Sign up for Concert Band as a course. Jazz Band holds auditions every September. Pep Band is open to anyone in Concert Band.",
      search_words: ["parades", "uniform"],
      not_on_page: ["Travel: Every other year the bands take a four-day trip in March.", "Dues: A $40 uniform fee for Pep Band and Concert Band."],
    },
  },
  {
    heading: "Board Game Guild",
    kind: "CLUB",
    lines: [
      "Teacher: [Mr. Rivera](mailto:coach@naperville203.org)",
      "Meetings: Every other Friday, 3:15 - 4:45 PM, Library",
      "Come play new and classic board games with friends. Bring your own or borrow one from our shelf. We teach the rules, so you never need to know a game before you come.",
      "Twice a year we host a game night for families, with snacks and a small tournament.",
      "Joining: Anyone can come to any meeting. No sign-up needed.",
      "Service hours: No",
      "Travel: No",
      "Dues: None",
      "News: Follow our board outside the library or join Google Classroom with code meeple7",
    ],
    reading: {
      summary: "Come play new and classic board games with friends. Bring your own or borrow one from our shelf. We teach the rules, so you never need to know a game before you come.",
      what_we_do: "Twice a year we host a game night for families, with snacks and a small tournament.",
      format: "RECREATION",
      main_category: "RECREATION",
      individual_or_team: "BOTH",
      style: ["RECREATIONAL"],
      teachers: [{ name: "Mr. Rivera", email: "coach@naperville203.org", title: "" }],
      meetings: [
        {
          name: "", how_often: "EVERY_OTHER_WEEK", days: ["FRI"], weeks_of_month: [], start_time: "15:15", end_time: "16:45", place: "Library", note: "",
          words: "Meetings: Every other Friday, 3:15 - 4:45 PM, Library", season: "NOT_STATED",
        },
      ],
      how_to_join: "OPEN",
      can_join_any_time: "YES",
      join_note: "Anyone can come to any meeting. No sign-up needed.",
      service_hours: "NO",
      search_words: ["tournament", "games"],
      not_on_page: ["News: Follow our board outside the library or join Google Classroom with code meeple7"],
    },
  },
  {
    heading: "Cooking Around the World",
    kind: "CLUB",
    lines: [
      "Sponsor: Mr. Bello, mr.bello@naperville203.org",
      "Questions? Write to worldcooking.example@gmail.com",
      "Each month we pick a country, learn about its food, and cook one dish together in the school kitchen.",
      "We meet on Thursdays, once a month, from 3:15 to 5:00 PM in Room 118. Dates are on the kitchen door.",
      "Past dishes: arepas, dumplings, jollof rice, pierogi",
      "Service hours: Members can earn 2 hours each time they help clean up.",
      "Dues: $25 for the year, which pays for ingredients. Due by October 1, 2026.",
      "To join, fill in the form at https://example.org/cooking-form by October 1, 2026. We can only take 24 members because of the size of the kitchen.",
      "Please tell us about any food allergies on the form.",
    ],
    reading: {
      summary: "Each month we pick a country, learn about its food, and cook one dish together in the school kitchen.",
      what_we_do: "Past dishes: arepas, dumplings, jollof rice, pierogi",
      format: "CLUB",
      main_category: "LANGUAGE_CULTURE",
      individual_or_team: "TEAM",
      style: ["CREATIVE", "RECREATIONAL"],
      teachers: [{ name: "Mr. Bello", email: "mr.bello@naperville203.org", title: "Sponsor" }],
      meetings: [
        {
          name: "", how_often: "MONTHLY", days: ["THU"], weeks_of_month: [], start_time: "15:15", end_time: "17:00", place: "Room 118", note: "Dates are on the kitchen door.",
          words: "We meet on Thursdays, once a month, from 3:15 to 5:00 PM in Room 118.", season: "NOT_STATED",
        },
      ],
      dates: [
        {
          title: "Sign-up form due", kind: "SIGN_UP_DEADLINE", month: 10, day: 1, year: "2026", weekday: "NOT_STATED", last_month: 0, last_day: 0, start_time: "", end_time: "",
          place: "", note: "", words: "fill in the form at https://example.org/cooking-form by October 1, 2026", confirmed: "YES",
        },
      ],
      how_to_join: "APPLICATION",
      can_join_any_time: "NO",
      sign_up_link: "https://example.org/cooking-form",
      service_hours: "YES",
      search_words: ["food", "arepas", "dumplings"],
      not_on_page: [
        "Service hours: Members can earn 2 hours each time they help clean up.",
        "Dues: $25 for the year, which pays for ingredients. Due by October 1, 2026.",
        "Member limit: We can only take 24 members because of the size of the kitchen.",
        "Food allergies: Please tell us about any food allergies on the form.",
      ],
    },
  },
  {
    heading: "Debate Workshop",
    kind: "CLUB",
    lines: [
      "Coach: Mrs. Okafor (mrs.okafor@napervile203.org)",
      "Captains: Jordan Vale and Riley Marsh",
      "Practice speaking in front of people, building an argument, and changing your mind. We run a short debate at every meeting and give each other feedback.",
      "Mondays 3:15 PM, Room 305",
      "Home tournament: Saturday, February 14, 2027, all day",
      "State tournament: March 18-20, 2027",
      "Tryouts are not needed for the workshop. Students who want to compete talk to Mrs. Okafor first.",
      "Travel: We go to four tournaments a year, always by school bus. One is overnight.",
      "Dues: $30 for tournament entry. Help is available.",
    ],
    reading: {
      summary: "Practice speaking in front of people, building an argument, and changing your mind. We run a short debate at every meeting and give each other feedback.",
      typical_session: "We run a short debate at every meeting and give each other feedback.",
      format: "ACADEMIC_TEAM",
      main_category: "HUMANITIES",
      individual_or_team: "BOTH",
      style: ["COMPETITIVE", "ACADEMIC"],
      teachers: [{ name: "Mrs. Okafor", email: "mrs.okafor@napervile203.org", title: "Coach" }],
      student_leaders: [
        { name: "Jordan Vale", title: "Captain" },
        { name: "Riley Marsh", title: "Captain" },
      ],
      meetings: [
        {
          name: "", how_often: "WEEKLY", days: ["MON"], weeks_of_month: [], start_time: "15:15", end_time: "", place: "Room 305", note: "",
          words: "Mondays 3:15 PM, Room 305", season: "NOT_STATED",
        },
      ],
      dates: [
        {
          title: "Home tournament", kind: "TOURNAMENT", month: 2, day: 14, year: "2027", weekday: "SAT", last_month: 0, last_day: 0, start_time: "", end_time: "",
          place: "", note: "", words: "Home tournament: Saturday, February 14, 2027, all day", confirmed: "YES",
        },
        {
          title: "State tournament", kind: "TOURNAMENT", month: 3, day: 18, year: "2027", weekday: "NOT_STATED", last_month: 3, last_day: 20, start_time: "", end_time: "",
          place: "", note: "", words: "State tournament: March 18-20, 2027", confirmed: "YES",
        },
      ],
      how_to_join: "OPEN",
      join_note: "Tryouts are not needed for the workshop. Students who want to compete talk to Mrs. Okafor first.",
      search_words: ["speech", "speaking", "argument"],
      not_on_page: ["Travel: We go to four tournaments a year, always by school bus. One is overnight.", "Dues: $30 for tournament entry. Help is available."],
    },
  },
  {
    heading: "Girls' Golf",
    kind: "SPORT",
    lines: ["Head coach: Mr. Lee", "Season: August to October. Practice every day after school at the town golf course.", "Tryouts are the second week of August."],
  },
  {
    heading: "Juggling Club",
    kind: "LISTED_ONLY",
    lines: [],
  },
  {
    heading: "Kite Club",
    kind: "CLUB",
    lines: [
      "Sponsor: Mr. Lee (teacher@naperville203.org)",
      "President: Avery Stone (avery.stone@stu.naperville203.org)",
      "When and where: Tuesdays after school, 3:15 - 4:15 PM, Room 214",
      "What is Kite Club? We design, build and fly our own kites. Each season we try a new shape, from simple diamonds to box kites. Everyone goes home with a kite they made.",
      "What we do during the year:",
      "- Build a diamond kite in the fall and a box kite in the winter",
      "- Visit the Frozen Lake Kite Festival in January",
      "- Run a kite table at the elementary school fair",
      "First meeting: Tuesday, September 8, 2026",
      "Spring Kite Day: Saturday, April 17, 2027, 10:00 AM - 2:00 PM, Meadow Park",
      "How to join: Just come to any meeting. New members are welcome all year, and no experience is needed.",
      "Service hours: Yes. Members can earn up to 10 hours by running the kite table.",
      "Travel: One bus trip to the festival in January.",
      "Dues: $15 per year for kite materials. Ask Mr. Lee if you need help paying.",
      "Stay in touch: Google Classroom code kite4me",
    ],
    reading: {
      summary: "We design, build and fly our own kites. Each season we try a new shape, from simple diamonds to box kites. Everyone goes home with a kite they made.",
      what_we_do: "- Build a diamond kite in the fall and a box kite in the winter\n- Visit the Frozen Lake Kite Festival in January\n- Run a kite table at the elementary school fair",
      format: "CLUB",
      main_category: "RECREATION",
      other_categories: ["ARTS"],
      individual_or_team: "INDIVIDUAL",
      style: ["CREATIVE", "RECREATIONAL"],
      teachers: [{ name: "Mr. Lee", email: "teacher@naperville203.org", title: "Sponsor" }],
      student_leaders: [{ name: "Avery Stone", title: "President" }],
      meetings: [
        {
          name: "", how_often: "WEEKLY", days: ["TUE"], weeks_of_month: [], start_time: "15:15", end_time: "16:15", place: "Room 214", note: "",
          words: "Tuesdays after school, 3:15 - 4:15 PM, Room 214", season: "NOT_STATED",
        },
      ],
      dates: [
        {
          title: "First meeting", kind: "SPECIAL_MEETING", month: 9, day: 8, year: "2026", weekday: "TUE", last_month: 0, last_day: 0, start_time: "", end_time: "",
          place: "", note: "", words: "First meeting: Tuesday, September 8, 2026", confirmed: "YES",
        },
        {
          title: "Spring Kite Day", kind: "OTHER", month: 4, day: 17, year: "2027", weekday: "SAT", last_month: 0, last_day: 0, start_time: "10:00", end_time: "14:00",
          place: "Meadow Park", note: "", words: "Spring Kite Day: Saturday, April 17, 2027, 10:00 AM - 2:00 PM, Meadow Park", confirmed: "YES",
        },
      ],
      how_to_join: "OPEN",
      can_join_any_time: "YES",
      join_note: "Just come to any meeting. New members are welcome all year, and no experience is needed.",
      service_hours: "YES",
      search_words: ["festival", "flying"],
      not_on_page: [
        "Service hours: Members can earn up to 10 hours by running the kite table.",
        "Travel: One bus trip to the festival in January.",
        "Dues: $15 per year for kite materials. Ask Mr. Lee if you need help paying.",
        "Stay in touch: Google Classroom code kite4me",
      ],
    },
  },
  {
    heading: "Morning Math League",
    kind: "CLUB",
    lines: [
      "Sponsor: Mr. Lee, teacher@naperville203.org",
      "We solve contest problems in teams of four, share our methods, and enter six math contests a year.",
      "Meets Wednesdays before school, 6:50 - 7:30 PM, Room 201",
      "Contest scores count toward the conference trophy.",
      "Anyone who likes puzzles is welcome.",
      "Service hours: No. Travel: No. Dues: None.",
    ],
    reading: {
      summary: "We solve contest problems in teams of four, share our methods, and enter six math contests a year. Anyone who likes puzzles is welcome.",
      what_we_do: "Contest scores count toward the conference trophy.",
      format: "ACADEMIC_TEAM",
      main_category: "STEM",
      individual_or_team: "BOTH",
      style: ["COMPETITIVE", "ACADEMIC"],
      teachers: [{ name: "Mr. Lee", email: "teacher@naperville203.org", title: "Sponsor" }],
      meetings: [
        {
          name: "", how_often: "WEEKLY", days: ["WED"], weeks_of_month: [], start_time: "06:50", end_time: "07:30", place: "Room 201", note: "",
          words: "Meets Wednesdays before school, 6:50 - 7:30 PM, Room 201", season: "NOT_STATED",
        },
      ],
      how_to_join: "OPEN",
      service_hours: "NO",
      search_words: ["contest", "puzzles"],
    },
  },
  {
    heading: "Recycling Crew",
    kind: "CLUB",
    lines: [
      "Sponsor: Ms. Patel (sponsor@naperville203.org)",
      "We empty the blue bins, sort what is in them, and teach the school what can be recycled. The money from cans goes to new trees for the front lawn.",
      "Travel: [Yes/No]",
      "Service hours: Yes, for every hour you help.",
    ],
    reading: {
      summary: "We empty the blue bins, sort what is in them, and teach the school what can be recycled. The money from cans goes to new trees for the front lawn.",
      format: "SERVICE_ORGANIZATION",
      main_category: "SERVICE_LEADERSHIP",
      individual_or_team: "TEAM",
      style: ["SERVICE"],
      teachers: [{ name: "Ms. Patel", email: "sponsor@naperville203.org", title: "Sponsor" }],
      service_hours: "YES",
      search_words: ["trees", "cans"],
      not_on_page: ["Service hours: Yes, for every hour you help."],
    },
  },
  {
    heading: "Science Olympiad",
    kind: "CLUB",
    lines: [
      "Sponsor: Ms. Patel (sponsor@naperville203.org)",
      "Teams of 15 compete in 23 events, from building bridges to naming birds.",
      "Meets Tuesdays, 3:15 - 5:00 PM, Room 240",
      "Service hours: No",
      "Travel: Yes. Regionals are an hour away, and the state tournament is overnight.",
      "Dues: $35, which covers a team shirt.",
    ],
    reading: {
      summary: "Teams of 15 compete in 23 events, from building bridges to naming birds.",
      format: "ACADEMIC_TEAM",
      main_category: "STEM",
      individual_or_team: "TEAM",
      style: ["COMPETITIVE", "ACADEMIC"],
      teachers: [{ name: "Ms. Patel", email: "sponsor@naperville203.org", title: "Sponsor" }],
      meetings: [
        {
          name: "", how_often: "WEEKLY", days: ["TUE"], weeks_of_month: [], start_time: "15:15", end_time: "17:00", place: "Room 240", note: "",
          words: "Meets Tuesdays, 3:15 - 5:00 PM, Room 240", season: "NOT_STATED",
        },
      ],
      service_hours: "NO",
      search_words: ["bridges", "birds"],
      not_on_page: ["Travel: Regionals are an hour away, and the state tournament is overnight.", "Dues: $35, which covers a team shirt."],
    },
  },
  {
    heading: "Stargazers",
    kind: "CLUB",
    lines: [
      "Teachers: Ms. Patel (sponsor@naperville203.org) and Mr. Rivera (coach@naperville203.org)",
      "We look at the night sky together. On clear nights we set up telescopes on the softball field. On cloudy nights we stay inside and watch a short film about space.",
      "We meet the second Wednesday of every month at 7 PM in the planetarium.",
      "Bring a coat and a friend. You don't need your own telescope.",
      "Service hours: No",
      "Travel: No",
      "Dues: None",
    ],
    reading: {
      summary: "We look at the night sky together. On clear nights we set up telescopes on the softball field. On cloudy nights we stay inside and watch a short film about space.",
      format: "CLUB",
      main_category: "STEM",
      individual_or_team: "BOTH",
      style: ["RECREATIONAL", "ACADEMIC"],
      teachers: [
        { name: "Ms. Patel", email: "sponsor@naperville203.org", title: "" },
        { name: "Mr. Rivera", email: "coach@naperville203.org", title: "" },
      ],
      meetings: [
        {
          name: "", how_often: "MONTHLY", days: ["WED"], weeks_of_month: ["SECOND"], start_time: "19:00", end_time: "", place: "Planetarium", note: "Bring a coat and a friend. You don't need your own telescope.",
          words: "We meet the second Wednesday of every month at 7 PM in the planetarium.", season: "NOT_STATED",
        },
      ],
      service_hours: "NO",
      search_words: ["astronomy", "telescopes", "space"],
    },
  },
  {
    heading: "Starting a New Club",
    kind: "OTHER",
    lines: ["Find a teacher who will be your sponsor, then ask for the new club form in the main office. New clubs are approved in September and January."],
  },
];
