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
