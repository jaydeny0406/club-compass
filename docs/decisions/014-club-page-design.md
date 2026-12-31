# 014 The club page design

Requested by the product owner on 2026-12-26, who approved these pictures before anything was built:

* [A club with every answer](../design/club-page/1-full-club.png)
* [A club with only a few answers](../design/club-page/2-club-with-few-answers.png)
* [The same page on a phone](../design/club-page/3-phone.png)

**Layout**
* A banner across the whole window: activity format and categories, the name in large letters, the
  styles, individual or team, and the keywords. Its color and pattern come from the main category.
* Left: About Our Club (the club's picture if it has one, see [decision 017](017-club-pictures.md), the
  summary, what practice looks like, and up to three numbers), Upcoming events, The school year at a
  glance.
* Right: Can I join?, Meeting details (when it meets and the time commitment), Club leadership and
  website. People are shown with their initials, not with photos.
* On a phone everything is in one column: about, joining, meetings, events, the year, leadership.
* The font is Outfit, on the whole site. The site serves it itself, so visitors' browsers never ask
  Google for it.

**Nothing says "Not provided" anymore.** An answer nobody gave is left out, and a section without any
answers isn't there. Compare still says "Not provided", because its rows have to line up.

**Can I join?** follows decision 003. "Join in October?" is a line of its own when a club doesn't take
members all year: Yes, No, Maybe, or "Until Oct 9" when the sign-up deadline is in October. When a
club is closed, or students should ask the sponsor, there is an "Email …" button for the first teacher
with an email. The club's own sign-up form is a second button, until sign-up closes.

**The school year at a glance** (`src/lib/activities/year-chart.ts`)
* One bar for each stretch of the year with the same hours per week. The numbers are the ones from
  decision 013, so a lighter stretch of less than four weeks next to a busier one is part of it.
* Coming events are pins with their names. A name that would touch another one goes one line lower.
  Without any room it is left out, because the list of events above has it too.
* September to May, plus summer months in which the club has its own dates or events.
* Not shown when no hours are known. Screen readers get the same information as a list.

The staff preview uses the same component, so it always looks like the student page.
