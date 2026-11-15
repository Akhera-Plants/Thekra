# Session hand-off — change log and open items (2026-11-15)

Written so a new session (for example Claude Code on the owner's own machine) can continue without the cloud
conversation this came from. Read [PROJECT_GUIDE.md](../guide/PROJECT_GUIDE.md) first; its snapshot is 2026-10-23, so
everything below is what changed after it. When this file and the code disagree, the code wins.

## 1. State at hand-off

- `main` = `master` = `08b6b83` (Round 8 final touches). Branch `rrrr/ligmat-system-improvements-bd662f-e4dpmx` is at the
  same commit before this hand-off file. Main was moved by fast-forward push of the branch, with the owner's approval.
- Android test APKs: GitHub release tags `android-test-N` built by `.github/workflows/android-apk.yml` on `main`.
  Latest built: `android-test-22`. Next tag: `android-test-23`. Download the asset with `gh api` (octet-stream).
- Not verified by this hand-off: that Vercel has deployed `08b6b83` and applied migration `20261111120000`
  (`round8_circle_report_status`). Vercel runs `prisma migrate deploy` on build, so check the deployment.

## 2. Change log since the guide snapshot (from git history)

- **2026-10-28 — practice layer.** `packages/practice-core` (schedules, Hijri, ICS, plan engine, sin program, kinship);
  practice catalog and occasions calendar API; synced store v2 with tombstones; encrypted sin vault; web push on a QStash
  timer; MV3 browser extension; mobile habits and local reminders; lecturer hadith batch loaded into the DB.
- **2026-10-29 — «رفقة» circles (now «صحبة») and the app catch-up.** Private circles tables and API; the app gets the
  website's design system, «عاداتي» as a today hub, several leave programs side by side, «لماذا هذه الآية؟»; PRs #5–#8.
- **2026-10-31 — redesign phases 1–7.** «ورد اليوم» and «سجلّي»; limits, pause, graduation, periodic acts, merciful
  streak; «تخفَّف» (weak moment, triggers, mend-it steps); the six stations of self-review and one notification policy;
  knowledge and heart; reminder sets, widgets, new-tab page, prayer-time anchors; «الأسماء الحسنى»; APK workflow.
- **2026-11-01 → 11-02 — owner rounds 2–3.** One «تخفَّف» for every sin, side menu and drawer, «عاداتي» for both web and
  app, a time window per deed, «لحظة مجاهدة», always-encrypted «تخفَّف», habit loops, «مواسم الخير» tabs.
- **2026-11-03 — round 4.** Per-habit make-up deeds with evidence, chosen evening time and weekly review day, regrouped
  reminders, background art removed.
- **2026-11-07 — round 5.** App tabs الرئيسية · عاداتي · المزيد, customizable home, 44px targets, paired actions, flower
  dividers, «لحظة مجاهدة» acts per sin tied to public texts.
- **2026-11-09 — round 6.** «عاداتي» tabs (اليوم · العادات · الأعمال الدورية · محاسبتي · سجلّي), archive, minimum, day
  states, reflections, qada, periodic acts, circle invites, reader changes; web/app parity QA fixes.
- **2026-11-10 — round 7.** See [2026-11-10-owner-round-7.md](../plan/2026-11-10-owner-round-7.md): identity colours
  (cream/gold to white), custom confirm dialogs and toasts, reader badges and tafsir tabs, habits C1–C7, «رفقة» renamed
  «صحبة» with rounds, chat feed and reports, reports never hide a text automatically, encrypted DB backup,
  «وجه التذكير» written to production.
- **2026-11-11 — round 8.** «الدليل» renamed «المعينات»; weekly and evening reviews as real fillable forms; owner's 13
  answers recorded in [2026-11-11-owner-round-8-decisions.md](../plan/2026-11-11-owner-round-8-decisions.md); then the
  no-decision builds: device-key encryption and wipe at sign-out for «تخفَّف» (Q1), app-switcher cover, one free habit,
  periodic limit 8, circle-bound invites (7 days, single use), admin pages `circle-reports` and `link-concerns`,
  `GET /admin/quotes/ledger`, `expo-file-system` dependency.

## 3. Production data changes (Neon)

- «وجه التذكير» written for the 8,253 public text–topic links: 6,926 lines (Arabic and English) plus 1,327
  `NO_REAL_LINK` concerns. Only empty fields were written. Counts: SinQuote 1,370/346, GoodDeedQuote 4,260/927,
  ImanBranchQuote 1,296/54 (lines/concerns). Details in the round-7 plan file.
- An encrypted full backup (AES-256) taken before that write was handed to the owner. The password was never committed.
  Upload of the encrypted file to a GitHub release was blocked by the environment's safety check; the owner uploads it.
- Rule that stays in force: writes to production need the owner's explicit OK after a fresh backup.

## 4. Open items

1. **Owner yes/no on the review page decisions.** Page: https://claude.ai/artifact/5tGMH2CsBrgfEd2DNTBRrL (private;
   answers are stored in the page's database as `decisions/{id}`). Items: D1–D14, the moment items D2.x, and for the
   despair/return section S1–S3 and C1–C14.
2. **Despair/return proposals — build nothing before a sheikh and a clinician sign off on the wording.** Reviewed v2 is
   in [2026-11-11-despair-return-review-v2.json](../plan/2026-11-11-despair-return-review-v2.json) (sheikh questions,
   clinician questions, wording blocks, dropped items). Three agent reviewers (Sharia, psychology, UI) produced it; they
   are not a sheikh or a clinician.
3. **Safety gap, urgent:** the public sin pages «قتل الإنسان نفسه» (slug `intihar`, 26 accepted texts) and «قتل النفس»
   (slug `qatl`, 78) have no description and nothing that points a person at risk to help. Verified read-only on
   production. Decisions S1–S3 address it; the wording needs the sheikh and the clinician.
4. Owner questions still open: password-reset email provider (Q4); should the REVIEWER role see the new admin pages and
   should a report be able to remove a member; button wording «تخفَّف من هذه المعصية»; store URLs and universal-link
   association files; `/dev/kit` returning 404 in a production build; a seeded check of the home moments row; a legible
   copy of the image of real-user suggestions.
5. Deferred: periodic acts siyam-arafah/ashura; `docs/plan/labels-to-decide.md`; browser-extension publishing; A-04/W-07
   data fixes; rotating suggested messages (D9) and the familiarity problem; garden ideas; occasions decision.
6. **Before any move off Vercel** read [MIGRATION_OFF_VERCEL.md](../deploy/MIGRATION_OFF_VERCEL.md) and remind the owner;
   refresh-token revocation (Q12) is deferred to that move.

## 5. Working rules that came from this conversation

- Reports to the owner: short Arabic — done / verified / not verified / what he must do. Review pages with yes/no
  before building; nothing added that he did not ask for; test everything before reporting.
- UI rules: expert minimal UI, every button bordered or solid, one solid primary per area, paired buttons same size, a
  toast after saves, brand greens only (no cream or gold), flower divider between sections, same names on web and app,
  both languages complete, healthy non-shaming Arabic, Western digits.
- Never put credentials in the repo or in commits. Never `git add -A` (it swept temporary folders into commits twice;
  `.gitignore` now ignores `dist-*/`, `.r8*/`, `frontend-r8*/`). Do not work around a denied safety check.
- CI note: `design-tokens` and `rtl-lint` use `rg` on `frontend/src`; a `#hex` literal fails even inside a comment.
- A runner DNS failure on `apt-get install ripgrep` failed those two jobs twice; the same `rg` commands pass locally.

## 6. Not carried by the repo

Screenshots and scratch builds of the review pages lived only in the cloud session. The published review pages and
their stored answers are in the owner's claude.ai artifacts list.
