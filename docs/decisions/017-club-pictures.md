# 017 One picture per club

Requested by the product owner on 2026-12-31. Migration: `20261231100000_club_pictures.sql`. Pictures:
[the club page](../design/club-page/4-club-with-picture.png),
[Explore](../design/club-page/5-explore-with-picture.png),
[choosing a picture](../design/club-page/6-choose-picture.png). They show a drawing, not a real photo.

**What was decided**
* A club can have one picture. Its teachers and the school's administrators can add it, change it, and
  take it away.
* On the club page it is in "About Our Club", above the description. The banner stays as it is.
* The cards in Explore and on Saved Activities have a small version on top. A club without a picture
  keeps only its color.
* Before a picture is saved, the teacher ticks "Everyone in this picture is allowed to be shown". Who
  ticked it, and when, is kept. Students then see the picture right away.

**Who can see it.** Only people who are signed in at the school, with the same rules as for the club
itself: the picture of a draft is as hidden as the draft. There are no public links. The files are in a
private bucket, and `/pictures/…` hands them out with the rights of the person who asks.

**What happens to a photo**
* It is drawn again in the browser, in two sizes (1600 × 900 and 640 × 360). Only those two are sent.
  That makes them small, and it leaves out everything else a photo file can hold, such as where and when
  it was taken.
* The server checks this again: it takes only real JPEG files of the right size, and removes such
  details itself (`src/lib/pictures/jpeg.ts`).
* Changing or removing a picture deletes the old files for good. If that doesn't work, the teacher is told,
  and what to do about it.

## Choices made while building it

* The place in the form is the end of step 2, "What it is", after the questions. My Activities has an
  "Add a picture" button on every club that has none yet.
* Every picture is 16:9, so that the cards line up. A photo with another shape can be moved up and down,
  or left and right, until the right part shows. There is no zoom.
* A photo has to be at least 640 pixels wide. JPG, PNG and WebP work. An iPhone turns its own format into
  JPG by itself when a photo is chosen on the phone.
* A picture belongs to the club, not to the school year, so it stays when a new year starts.
* It isn't counted in "% of questions answered", because it is optional.

## To check with the school

Some families may have told the school that their child must not be in pictures. The tick makes teachers
think of that, but only the school knows the list and its rules.
