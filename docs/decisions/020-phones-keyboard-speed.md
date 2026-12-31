# 020 Phones, keyboard, errors and speed

Requested by the product owner on 2026-12-31: "Go over every page on phones and laptops: keyboard use,
readable colors, error messages and speed, and fix what I find." Migration:
`20261231220000_faster_access_rules.sql`.

## Small screens

* **Tables** become one card per row below 1024 pixels, so upright tablets get cards too. Squeezed into a
  narrower table, long names and buttons broke into many lines.
* **Compare** on a phone writes each question above its answers. That way two clubs fit side by side. With
  three or four, the clubs can be swiped sideways. The club names stay on top while scrolling down.
* **The seven steps of the form** are one row of small numbered buttons on phones and tablets. On a laptop
  they stay a list on the side.
* **The bar with the clubs to compare** keeps to one row that can be swiped. It covered up to 43% of a
  phone before.

## Keyboard and screen readers

* A window gives the focus back to the button that opened it. A form that opens in the place of its button
  takes the focus, and gives it back when it closes.
* Pressing Continue or Back while an answer is wrong goes to that answer. "Not saved yet" and "Couldn't
  save" stay in view while scrolling.
* Every page has its own title, one main heading, and a link that skips the menu.
* Text on the soft green, yellow and red boxes is a step darker than before.

## When something goes wrong

| What happened | What people see |
| --- | --- |
| The page failed to load | "Something went wrong", with a "Try again" button that asks for the page once more. The menu stays, if it isn't what failed |
| The page or the club isn't there | "We couldn't find that page", with the menu and a link to Explore |
| It's for teachers or administrators only | "You don't have access" |
| Something couldn't be saved | a message next to the button. What was typed stays |
| The database can't be reached | an error, and not the sign-in page. Nobody is signed out just because the connection is gone |

## Speed

* **Access rules as lists.** Before, the database asked "may this person see this?" again for every row.
  Now it finds out once per question which schools, clubs and yearly pages somebody may see. The rules
  themselves are the same: `supabase/tests/13_access_lists.sql` compares both ways, and so did a one-time
  check with 46 accounts and 24 tables.
* **Links don't fetch their page early.** Next.js normally does that for every link on the screen. Here
  every page is made for the person who is signed in, so nothing useful arrives early, and a list with 100
  clubs asked the server about each one. Clicking is just as fast without it (measured). All links use
  `src/components/ui/link.tsx`, and the lint rules refuse the normal one.
* **No loading page, but a loading line.** A thin line appears on top when the next page takes longer than
  0.2 seconds. A loading page would always stay for at least 0.3 seconds, which makes quick pages slower.
  It would also answer "found" for pages that don't exist.
* **Every page asks Supabase whether the session still counts.** That costs up to 0.1 seconds. In return,
  signing out ends the session everywhere at once, for example on a school computer somebody forgot. The
  quicker way would let such a session go on for up to an hour.

## Checked automatically from now on

`tests/e2e/pages.spec.ts` opens every page as a visitor, student, teacher and administrator, on a laptop
and on a phone. It fails when a page breaks an accessibility rule that a program can check (with
[axe-core](https://github.com/dequelabs/axe-core)), is wider than the screen, or has no title or main
heading of its own. A program can't find everything, so new pages still need a look by a person.
