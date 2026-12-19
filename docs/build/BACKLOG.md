# Backlog

Items recorded for later. None of them is scheduled yet.

## Slim the database after classification

Keep only ayat and Sahihayn hadith that are linked to a topic or an iman branch, or that a takhrij row references. Drop the rest. The dropped texts can be imported again from the pinned corpora.

## Akhlaq view

A view named «الأخلاق والتزكية»: each virtue with its opposite and its balance, using the TopicLabel rows. The owner will supply the reference, for example «خلق المسلم» للغزالي.

## Offline-first content in the app

Proposed 2026-12-19, approved by the owner as a future plan. Today «عاداتي» already works offline: practice data lives on the device and syncs later. Content does not: the app only keeps what the reader has already opened (the TanStack Query persister), and anything new needs a connection.

**Decision: do not ship the whole corpus inside the app binary.** A content fix would then need a new build and a store review, and readers on old versions would keep the error. The surah-name fix of 2026-12-19 (436 verses corrected in production, live for everyone at once) shows why. Content also changes often (text review, grades, «وجه التذكير», أسباب النزول later), and the Arabic text alone is about 32 MB (hadith 25 MB, book excerpts 5.6 MB, Quran 1.3 MB) before explanations, tafsir and topic links.

The server stays the source of truth. The plan:

1. **The Quran ships inside the app.** Its text does not change and it is small. A build-time test compares it with Quran.com (text, surah numbers and names, verse counts). The bundled copy is only a starting point: corrections reach it through the same change feed as everything else.
2. **Other content downloads to a local database** (SQLite) on first launch or in the background, section by section. After that, reading and search work offline.
3. **Updates arrive as changes, not as app releases.** Every content change on the server (add, edit, delete) gets an increasing content version. On each app open and in the background, the app asks for the changes since its version and applies them:
   - an edit replaces the text;
   - a delete removes the text from the device, and from the reader's saved items;
   - an addition appears in its place.
   A device that has been offline for long gets a fresh full pack instead of a long list of changes.
4. **Urgent fixes.** A change can be marked urgent (an error in a Sharia text). The app applies it on its first connection, before showing the page.

Limit: a device that stays offline keeps the old content until it connects. That is true of any offline app; today the same reader cannot read at all without a connection.

## Ready programs and group challenges (target: before Ramadan 1448)

Proposed 2026-12-19. The owner wants this live by the end of Sha'ban 1448 (early February 2027, approximate), not now. Until then it stays in this plan only: nothing in the app or the site mentions it, not even «coming soon».

**Ready programs (the individual part).** A program is a set of habits a member starts together for a fixed number of days, for example a fast from social media: no feeds after «العشاء», ten minutes of Quran in their place, and so on. It is built on the habits we already have (one plan per habit, started on the same day) and needs no login and no server work. Other programs follow the same shape and are kept here until launch.

**Group challenges (the shared part).** A challenge is one program or habit that many members join for the same days.

- **Login is required to join.** Everything else stays usable without an account.
- **Nobody sees anybody.** A member sees only a total for the challenge: how many finished today, or better the share of participants who finished. The total is computed on the server and cached (refreshed about every 15 minutes), so the database is not asked once per reader. The total stays hidden until a challenge has enough participants (about 10), so a small group cannot point to one person.
- **No moderation.** A member only marks «أتممت اليوم». There are no messages, names or comments.
- **Limits.** A challenge counts toward the member's habit limit like any habit (the owner allows more than three habits in total).
- **What differs from a normal habit in privacy.** A normal habit stays on the device and syncs privately. Joining a challenge tells the server that this account joined it. For a good deed that is harmless. For a challenge about leaving a sin (for example «الغيبة»), joining would reveal what the member struggles with. So such challenges are shown only as anonymous totals, and the joined list is never exposed to anyone, admins included, through any screen.
- **Abuse checks.**
  - One mark per member per challenge per day, enforced by a unique key on the server.
  - The day is checked against the server's clock, with a window wide enough for the member's time zone.
  - The client never sends a count.
  - The existing rate limits apply.
- **Notifications.** Only to members who joined, at most one every three hours, or sent by hand by the owner. The app uses Expo push (free). Web push follows `docs/deploy/MIGRATION_OFF_VERCEL.md`.

**Cost.**
- **Database:** small. One row per member per day: 1,000 members for 30 days is 30,000 short rows. The cached total costs one query per challenge every 15 minutes, whatever the number of readers.
- **Hosting:** the real cost. Vercel Hobby only runs scheduled jobs once a day, so a reminder every three hours needs the Pro plan (about $20 a month per member; check the current price before upgrading) or an outside scheduler.
- **Neon:** the free plan is likely enough at the start.
- **Work:** about one and a half to two weeks, covering:
  - the challenge, participant and daily-mark models, with a migration;
  - the endpoints and the cached total;
  - the scheduled reminder;
  - join and mark screens on the site and in the app;
  - an admin screen to create a challenge;
  - tests.
