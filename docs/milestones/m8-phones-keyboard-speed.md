# Milestone 8 - Phones, keyboard, errors and speed (2026-12-31)

Requested by the product owner on 2026-12-31: go over every page on phones and laptops, and fix what turns
up. What was decided is in [decision 020](../decisions/020-phones-keyboard-speed.md). Nothing about the
content of the site changed.

## How it was checked

* All 40 pages of the site (visitor, student, teacher and administrator) at six sizes: a small phone, a
  phone, an upright tablet, a laptop, a Chromebook, and a laptop zoomed to 200%. A program checked the
  accessibility rules it can check, and then the pictures were looked at one by one.
* All 19 windows and fold-out forms with the keyboard only, on a phone and on a laptop.
* The production build with the database switched off, in the middle of using it.
* Speed with a made-up school of 150 clubs and 2,500 students, and a processor slowed down to a quarter.
  The school was removed again afterwards.

## What was found and fixed

**On phones and tablets**
* When saving failed at the bottom of a long form, the message was at the top, out of sight. Now it stays
  in view.
* Compare only showed one club at a time on a phone. Now two fit side by side, and the club names stay on
  top.
* The bar with the clubs to compare covered up to 43% of a phone. Now it is one row.
* Finding your way in the seven-step form took a lot of scrolling. Now the steps are one row of buttons.
* Tables were squeezed on upright tablets, and category names broke letter by letter on small phones.

**With the keyboard or a screen reader**
* Opening a form such as "Add a meeting time" lost the place of the keyboard. Now it goes to the form, and
  back afterwards.
* When Continue was pressed with a wrong answer, nothing said where it was. Now the keyboard goes there.
* Small text on green, yellow and red boxes was hard to read. It is darker now.
* Every page of the staff form had the same title in the browser. Now the title has the name of the club.

**When something goes wrong**
* With the database off, everyone was sent to the sign-in page, as if they had been signed out. Now the
  page says that something went wrong and has a "Try again" button. What was typed into a form stays.
* A wrong address inside a school showed a page without the menu. Now the menu stays.

**Speed**
* The database asked the same question about access again for every row. In a big school that took one to
  two seconds.
* Every link on the screen asked the server about its page before anybody clicked on it.
* When a page does take longer, a thin line on top shows that it is on its way.

Time until the server has the page ready, in a school with 150 clubs and 2,500 students:

| Page | Before | Now |
| --- | --- | --- |
| Explore | 1.0 s | 0.3 to 0.5 s |
| Saved Activities | 0.7 s | 0.3 s |
| My Activities (administrator) | 2.0 s | 0.2 s |
| Admin | 1.2 s | 0.2 s |
| All clubs | 1.5 s | 0.4 s |
| People | 0.4 s | 0.2 s |
| Club page, calendar, account, the form | 0.1 to 0.2 s | the same |

## Updating a site that already exists

One migration. It changes no data, and nobody sees more or less than before.

```powershell
npx supabase migration up
```

## Acceptance, from the product spec

| Rule | Checked by |
| --- | --- |
| Core tasks work on phone and Chromebook | browser tests at both sizes: find a club, save, compare, calendar, "I'm interested", fill in the form |
| No critical accessibility defects | 0 problems found by the program on any page or window, plus the keyboard check by hand |
| Pages load reliably | the times above, and the same pages opened again and again |
| Errors fail gracefully | the walk through the site with the database switched off, and unit tests |

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 558 of 558 pass (11 new) |
| Database tests | 506 of 506 pass (27 new) |
| Same access as before | 46 accounts compared on 24 tables: no difference |
| The local database and the migration files | identical (`supabase db diff`) |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 70 of 70 pass |

New: `tests/e2e/pages.spec.ts` opens every page on both sizes and repeats the automatic check, so a new
problem shows up right away.

## Known limits

* The program finds many problems, but not all. The site wasn't tried with a real screen reader user, on a
  real iPhone, or in Safari.
* Times on the internet will be different. They depend on where the site and the database run. Both should
  be in the same region (see the guide for going online).

**Next.** Milestone 9: guides for administrators and teachers, a script for showing the site, and the steps
for going online.
