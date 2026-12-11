# Thekra's current periodic-acts model, presets, kinship lists and good-deed topics

Scope: read-only study of the repo at `.claude/worktrees/ui-alternatives-research-c76f61` (branch `feature/home-habits-options`) and of the public API `https://thekra.vercel.app/v1` (GET only, no auth), read 2026-12-10. Paths are repo-relative with line numbers. Quote ids are shortened to 8 characters where the full id is not needed.

## 1. Presets today: the list, how an act is stored and scheduled, and the three acts that may be removed

### Takeaway
There are 8 presets in `PERIODIC_ACTS`. Each one is a thin pointer to one or more `kind: periodic` templates in `deed-schedules.yaml`. A periodic act is stored as an ordinary `Plan` with a `Rule`; there is no table of its own. The UI lists acts **only** through `PERIODIC_ACTS`. So if «صيام عاشوراء»، «صيام يوم عرفة» and «ختمة القرآن» are dropped from that array while their YAML templates stay, users who already added them keep their plans and reminders, but the plans no longer appear in the «الأعمال الدورية» tab or in the per-act notification switches. Their old per-act mutes also stop working. A "legacy / not offered" flag is safer than deleting the entries.

### Cited Findings
**The catalog (packages/practice-core/src/periodic.ts:45-60).** In tab order:

| # | key | Arabic | templates (deed-schedules.yaml) | default rule | deed topic | evidence ids | basis |
|---|---|---|---|---|---|---|---|
| 1 | `silat` | صلة الرحم والأحباب | `silat-ar-rahim`, `birr-walidayn`, `tafaqqud-jiran`, `tafaqqud-sadiq`, `iyadat-marid` (plus `circles: PEOPLE_CIRCLES`) | per person (see §2) | silat-ar-rahim / birr-al-walidayn / haqq-jar / hubb-fillah / iyadat-marid | 29ff8cf6, 7e67d670, a46a8d54, 257d186a, 02482181 | organizational |
| 2 | `sadaqah` | صدقة | `sadaqah-weekly` | `weekdays [5]` (Friday), 12:00 | sadaqah | 393df1bd («اتق النار ولو بشق تمرة», SAHIH) | organizational |
| 3 | `ithnayn-khamis` | صيام الاثنين والخميس | `siyam-ithnayn-khamis` | `weekdays [1,4]`, 04:30 | siyam | 54cb1111, 28b92310 | text |
| 4 | `ayyam-bid` | الأيام البيض | `siyam-ayyam-bid` | `hijriMonthDays [13,14,15]`, 04:30 | siyam | e4a9c1f0, 93f7d1ab | text |
| 5 | `khatma` | ختمة القرآن | `khatma` | `monthlyDay 28`, 20:00 | quran | 59504dff (SAHIH: «صم من كل شهر ثلاثة أيام، واقرأ القرآن في شهر») | organizational |
| 6 | `ziyarat-qubur` | زيارة القبور | `ziyarat-qubur` | `monthlyDay 1`, 16:00 | **zuhd** | 2ec98004 (Muslim 976, SAHIH) | organizational |
| 7 | `arafah` | صيام يوم عرفة | `siyam-arafah` | `hijriYearly 12/9`, 04:30 | siyam | 0d77e977 | text |
| 8 | `ashura` | صيام عاشوراء | `siyam-ashura` | `hijriWindow 1/9–10`, 04:30 | siyam | 0d77e977, dcbeea3e, 2f5090f5 | text |

Sources: [periodic.ts:45-60](packages/practice-core/src/periodic.ts); templates in [deed-schedules.yaml:245-492](backend/prisma/taxonomy/deed-schedules.yaml) (sadaqah-weekly 245-257, silat-ar-rahim 258-276, birr-walidayn 295-313, tafaqqud-jiran 314-332, tafaqqud-sadiq 333-351, iyadat-marid 352-370, siyam-ayyam-bid 371-388, siyam-ithnayn-khamis 389-406, siyam-arafah 410-427, siyam-ashura 428-445, kahf-jumua 446-462, khatma 463-475, ziyarat-qubur 476-492). I checked the evidence texts, grades and Muslim/Bukhari references through `GET /v1/quotes/{id}`.

- **The catalog comment says how the list was chosen.** Acts 5–8 were picked from templates that have public evidence. «سورة الكهف يوم الجمعة» (`kahf-jumua`) is waiting for a verified evidence id. «صلاة التسابيح» has no reviewed template. «عيادة المريض» is a people list inside act 1. — [periodic.ts:39-44](packages/practice-core/src/periodic.ts)
- **A periodic template with no evidence exists but is not offered.** `kahf-jumua` has `kind: periodic`, `deed: jumua`, `weekdays [5]` and `evidence: []`. — [deed-schedules.yaml:446-462](backend/prisma/taxonomy/deed-schedules.yaml)
- **File-level rules:**
  - `deed` must be an existing GoodDeed slug.
  - `basis: organizational` means the UI must say «اقتراح لتنظيم الوقت، وليس توقيتًا شرعيًا».
  - `evidence` must be Quote ids that are public, never invented ids.
  - A periodic template may have `evidence: []` until an id is verified.
  
  — [deed-schedules.yaml:1-21](backend/prisma/taxonomy/deed-schedules.yaml)
- **Storage: no new data type.** A periodic act is either a plan (from a template, or custom) or, for «صلة الرحم والأحباب», the member's `Relative` rows. — [periodic.ts:11-13](packages/practice-core/src/periodic.ts)
- **Custom acts.** A custom act is a plan with `habitKey = deedSlug = 'custom-periodic'`, `unit: 'times'`, `amount: 1`, a rule that is not daily, and at least one reminder slot. — [periodic.ts:25-26, 130-176](packages/practice-core/src/periodic.ts)
- **Rule types.** The `Rule` union is `daily | weekdays | everyNDays | everyNWeeks | monthlyDay (1–28) | hijriMonthDays | hijriYearly | hijriWindow`. Hijri rules use Umm al-Qura plus the user's `hijriOffset` (−2…+2). There is no rule kind for an occasion or an event; such acts are modelled as Hijri dates or windows. — [rules.ts:1-31, 50-89, 102-131](packages/practice-core/src/rules.ts)
- **A periodic rule is any rule that is not daily** (weekdays fewer than 7, or everyNDays with n > 1). — [periodic.ts:142-148](packages/practice-core/src/periodic.ts)
- **Arafah and Ashura are copies of calendar occasions.** Both presets reuse the rule and evidence of the public-calendar occasions `arafah` and `ashura`, and a backend test enforces that they match exactly. — [deed-schedules.yaml:37-57, 407-445](backend/prisma/taxonomy/deed-schedules.yaml); [practice-catalog.spec.ts:149-154](backend/src/modules/practice/practice-catalog.spec.ts)
- **Calendar occasions also exist on their own:** `ayyam-bid`, `ithnayn-khamis`, `arafah`, `dhul-hijja-ten`, `ashura`, `shawwal-six`, `ramadan-last-ten` and `jumua`. — [deed-schedules.yaml:22-78](backend/prisma/taxonomy/deed-schedules.yaml)
- **Limit.** `LIMITS.periodic = 8`. Plans of one catalog act count once. A plan outside the catalog list counts once per plan (`plan:<id>`). All people lists together count as one act. — [limits.ts:12-16, 33, 124-129](packages/practice-core/src/limits.ts)
- **How each code path finds periodic plans:**
  - `activePeriodicActs` loops **only over `PERIODIC_ACTS`**, then custom plans. It feeds the mobile «الأعمال الدورية» tab, the web `PeriodicView` and the notification settings in both clients. — [periodic.ts:104-118](packages/practice-core/src/periodic.ts); [PeriodicTab.tsx:66](mobile/src/components/practice/habits/PeriodicTab.tsx); [NotificationsSettings.tsx:283](mobile/src/components/settings/NotificationsSettings.tsx); [PeriodicView.tsx:71](frontend/src/features/practice/components/hub/PeriodicView.tsx); [frontend NotificationsSettings.tsx:196](frontend/src/features/practice/components/hub/NotificationsSettings.tsx)
  - `periodicActKeyOf` maps a plan to its catalog act key, or returns `null` for a template outside the list. The notification planner uses that key to honour `prefs.mutedActs`. — [periodic.ts:80-84](packages/practice-core/src/periodic.ts); [notify.ts:242-251](packages/practice-core/src/notify.ts)
  - `periodicActs` (next dates in today's agenda) uses `isPeriodicPlan` from the catalog's kind, **not** `PERIODIC_ACTS`. — [wird.ts:114-136](packages/practice-core/src/wird.ts)
  - A row's title comes first from the catalog template, then from `act.info`, then from `plan.title`. — [PeriodicTab.tsx:164-165](mobile/src/components/practice/habits/PeriodicTab.tsx)
- **Tests that encode the preset list:**
  - `round6.test.ts:437-449` checks the exact 8 Arabic names in order and the 5 circles.
  - `practice-catalog.spec.ts:136-155` checks that every `PERIODIC_TEMPLATE_KEYS` entry exists, is periodic and has evidence; that the silat templates equal all `people:` templates; that `PERIODIC_ACTS` has length 8; and that the arafah/ashura templates match their occasions.
  
  — [round6.test.ts:437-449](packages/practice-core/test/round6.test.ts); [practice-catalog.spec.ts:136-155](backend/src/modules/practice/practice-catalog.spec.ts)
- **Stale comments.** Three comments still say 7 periodic acts while the code says 8: [deed-schedules.yaml:16](backend/prisma/taxonomy/deed-schedules.yaml), [PeriodicTab.tsx:262](mobile/src/components/practice/habits/PeriodicTab.tsx) and [add.tsx:10-11](mobile/app/practice/add.tsx). The code is `LIMITS.periodic = 8` ([limits.ts:33](packages/practice-core/src/limits.ts)).

### Inferences
**If `khatma`, `arafah` and `ashura` were deleted from `PERIODIC_ACTS` but their YAML templates kept:**
- Existing plans keep their stored rule, title (from the catalog template) and reminders. `isPeriodicPlan` still uses the catalog kind, so the reminders still fire ([notify.ts:247-262](packages/practice-core/src/notify.ts)) and the acts still appear in `periodicActs`.
- The plans **disappear from the «الأعمال الدورية» tab** and from the notification-settings act list, because `activePeriodicActs` only iterates `PERIODIC_ACTS`. The user could no longer see, edit or delete them there.
- `periodicActKeyOf` would return `null`. A user who had muted `arafah`, `ashura` or `khatma` in `prefs.mutedActs` would **start getting those reminders again**.
- For limits, each such plan would count separately (`plan:<id>`) instead of once per act.
- Tests to update: the 8-name list and the length 8 (`round6.test.ts:438-447`, `practice-catalog.spec.ts:148`). The arafah/ashura vs occasions check reads the YAML directly, so it survives if the templates stay.

**A safer change:**
- Add a flag such as `offered: false` (or `legacy: true`) to `PeriodicActInfo`.
- Filter on that flag only in the add sheets: mobile `AddActSheet` at [PeriodicTab.tsx:268](mobile/src/components/practice/habits/PeriodicTab.tsx), and the web add list at [PeriodicView.tsx:289](frontend/src/features/practice/components/hub/PeriodicView.tsx).
- Keep the entries in `PERIODIC_ACTS`, so listing, act keys, mutes and limits keep working.
- Keep the templates in `deed-schedules.yaml`; `habitFor` needs them for the title, default rule and window.
- The Arafah and Ashura fasts stay covered as public-calendar occasions in any case.

### Gaps
- I did not run the app or the tests (read-only task).
- I did not check whether the web `PeriodicView` keeps its own add list beyond line 289. It filters `PERIODIC_ACTS` the same way.

## 2. «عيادة المريض» inside «صلة الرحم والأحباب», and what removing it would require

### Takeaway
Visiting the sick is not a kind of visit. It is a fifth **people list** (`circle: 'sick'`) inside act `silat`, with its own on-demand behaviour: due now, then every 2 days until the first visit is logged, then closed. Removing it would touch core types, sync validation, both clients, i18n, notifications, a backend invariant and tests. Existing `sick` rows would also need to stay readable.

### Cited Findings
- **Model.**
  - `PeopleCircle = 'kin' | 'parents' | 'neighbors' | 'friends' | 'sick'`, with `PEOPLE_CIRCLES` in that order.
  - `SICK_VISIT_EVERY_DAYS = 2`.
  - `Relative.circle` absent means `kin`.
  - `isRelativeOpen` is false for a sick person who has any history (already visited).
  - `sickRule(today)` returns `everyNDays n=2 anchor=today`.
  - `dueList` leaves out visited sick people.
  
  — [kinship.ts:15-23, 25-39, 118-129, 178-196](packages/practice-core/src/kinship.ts)
- **Validation.** `validateRelative` rejects a `circle` outside `PEOPLE_CIRCLES`. Removing `'sick'` from the list would therefore make existing synced sick rows invalid. — [kinship.ts:79-81](packages/practice-core/src/kinship.ts)
- **The act wiring.**
  - `silat` lists `iyadat-marid` among its templates and `circles: PEOPLE_CIRCLES`. — [periodic.ts:46-52](packages/practice-core/src/periodic.ts)
  - The YAML template `iyadat-marid` has `people: sick`, `everyNDays 2`, a window from sunrise to isha−60 minutes, and evidence 02482181 (Thawban, «من عاد مريضا لم يزل في خرفة الجنة», SAHIH). — [deed-schedules.yaml:352-370](backend/prisma/taxonomy/deed-schedules.yaml)
  - A backend test requires the silat templates to equal every `people:` template. — [practice-catalog.spec.ts:144-147](backend/src/modules/practice/practice-catalog.spec.ts)
- **Mobile form.** `relativeFromForm(values, id, today, circle)` uses `sickRule(today)` when `circle === 'sick'`; otherwise it uses the rhythm from the form. — [kinship-form.ts:83-101](mobile/src/lib/practice/kinship-form.ts)
- **Mobile `RelativeForm.tsx` has no sick logic of its own.** The screen passes `noRhythm` for the sick list. — [RelativeForm.tsx](mobile/src/components/practice/RelativeForm.tsx) (129 lines; no "sick" or "circle" match)
- **Mobile screen `kinship.tsx`:**
  - `ORDER` includes `'sick'` (line 53).
  - The circle comes from `?circle=` (lines 61-66).
  - `noRhythm` is set for sick on edit and add (lines 179, 184).
  - The «زرتهم» label appears at line 215.
  
  — [kinship.tsx](mobile/app/practice/kinship.tsx)
- **Web.** `SilatPeople.tsx:36, 182, 228` (the SECTIONS list and the «زرتهم» label) and `RelativeForm.tsx:49, 96` (`isSick` → `sickRule`). — [SilatPeople.tsx](frontend/src/features/practice/components/people/SilatPeople.tsx); [RelativeForm.tsx](frontend/src/features/practice/components/RelativeForm.tsx)
- **Notifications.** A sick person repeats every 2 days instead of weekly. — [notify.ts:10, 277](packages/practice-core/src/notify.ts)
- **Mobile i18n (ar.json):**
  - `practice.circles.sick` = {title «عيادة المريض», hint «أضفه حين يمرض، ويذكّرك كل يومين حتى تزوره.», visited «زرتهم»}.
  - `habitsTab.people.circles.sick` = «المرضى» (line 2378).
  - `habitsHub.periodic.silatHint` and `silatLead` both name «والمرضى» (around line 2674).
  
  — [ar.json](mobile/src/lib/i18n/ar.json)
- **Test.** `round6.test.ts:448` expects the 5 circles including `sick`. — [round6.test.ts](packages/practice-core/test/round6.test.ts)
- **Not the same thing: the day state `'sick'`** («مرض شديد», the member himself is ill) in `day-state.ts:36-40` is unrelated to the sick list. — [day-state.ts](packages/practice-core/src/day-state.ts)

### Inferences
**Removing the sick list from «صلة الرحم والأحباب», as a minimum safe change:**
1. Stop offering it: remove `'sick'` from the UI ordering lists (`kinship.tsx` ORDER, `SilatPeople` SECTIONS) and from the `silatHint`/`silatLead` copy.
2. Keep `'sick'` in the `PeopleCircle` type and in validation, so synced rows stay valid. Either show existing sick rows read-only or offer to move or delete them.
3. Decide whether `iyadat-marid` leaves `silat.templates`. If it does, the backend invariant at `practice-catalog.spec.ts:144-147` must change or the YAML `people: sick` must go.
4. Update `round6.test.ts:448`.

If visiting the sick becomes a stand-alone periodic act instead, note that its on-demand pattern (due until done once) does not fit any `Rule` kind. That is why it lives as a person row. A plan-based version would need a new mechanism.

### Gaps
- I did not look for analytics or sync-server code that might reference `circle: 'sick'` on the backend. The sync contract stores Relative rows as generic data.

## 3. Is there a «فرائض» model that could hold صلاة الجمعة? Is Jumu'a handled anywhere?

### Takeaway
No. «الفرائض» tracks only the five daily prayers, as per-day marks that are not plans. «قضاء» tracks prayers owed. Neither has a weekly or recurring obligation, and Friday prayer appears nowhere in the practice code. Jumu'a exists only as a content topic, a weekly calendar occasion and an unoffered periodic template («سورة الكهف يوم الجمعة»).

### Cited Findings
- **«الفرائض».** Opt-in rows for the five prayers: per day and prayer, a mark of `onTime` or `qada`. They are not plans, sit outside the limits, streak and reminders, are switched by `settings.fardTracking` and sync per (date, prayer). `FARD_PRAYERS = PRAYERS = ['fajr','dhuhr','asr','maghrib','isha']`. — [fard.ts:1-24](packages/practice-core/src/fard.ts); [prayer.ts:27](packages/practice-core/src/prayer.ts)
- **«قضاء الفوائت».** Prayers owed per prayer key (or `any`), a daily pace and make-up logs. Not a habit. — [qada.ts:1-30](packages/practice-core/src/qada.ts)
- **No Friday prayer in the practice code.** Searching `mobile/src`, `frontend/src`, `packages` and `backend/src` for `jumua` or «صلاة الجمعة» (tests excluded) finds only the `kahf-jumua` comments in periodic.ts and a web theme link. — [periodic.ts:42, 77](packages/practice-core/src/periodic.ts)
- **The notification kind `friday` is the weekly-review reminder** (`fridayReview`), not Jumu'a. The occasion reminders never cover Mondays/Thursdays or Friday. — [notify.ts:12-16, 61, 76-78](packages/practice-core/src/notify.ts)
- **Jumu'a in content:**
  - Topic `jumua` «يوم الجمعة وصلاتها»: 35 public texts. Themes: jumua-fadl 17, jumua-ghusl 13, jumua-khutba 2.
  - Weekly occasion `jumua` (`weekdays [5]`, evidence 36d5d59d «خير يوم طلعت عليه الشمس يوم الجمعة», SAHIH).
  - Template `kahf-jumua` with `evidence: []`.
  
  — [GET /v1/good-deeds/jumua/quotes](https://thekra.vercel.app/v1/good-deeds/jumua/quotes?lang=ar&limit=1); [deed-schedules.yaml:72-78, 446-462](backend/prisma/taxonomy/deed-schedules.yaml); [topic-themes.yaml:352-354](backend/prisma/taxonomy/topic-themes.yaml)
- **No reminder text for al-Kahf on Friday.** A search for «الكهف» returned only Quran verses and an unrelated hadith on its first page, so no published Kahf-on-Friday hadith turned up. — [GET /v1/quotes?q=الكهف](https://thekra.vercel.app/v1/quotes?q=%D8%A7%D9%84%D9%83%D9%87%D9%81&lang=ar)
- **Friday-ghusl texts exist** (for example 324e46d7, HASAN: «من اغتسل يوم الجمعة، واستن، ومس من طيب…»). — [GET /v1/quotes/324e46d7…](https://thekra.vercel.app/v1/quotes/324e46d7?lang=ar)

### Inferences
**Ways to add a Friday item:**
- **A periodic preset.** `weekdays [5]` with deed `jumua`, evidence 36d5d59d or the ghusl texts, and an organizational slot. This fits the model as it stands.
- **«الفرائض».** This would mean a sixth key in the marks, which only covers the five prayers today. It would be a schema/sync change, and it would duplicate dhuhr on Fridays.
- «سنن الجمعة» (ghusl, going early, listening to the khutba) are best handled as a periodic act tied to the `jumua` topic.

### Gaps
- I could not confirm whether a published Kahf-on-Friday hadith exists under another wording. The `/v1/quotes?q=` search is a loose token match.

## 4. Thekra's good-deed topics (77) and which candidate deeds they support

### Takeaway
The source of truth is `backend/prisma/taxonomy/taxonomy.yaml`, which has 81 `side: DO` rows. The public API serves 77: three rows are `hidden` or `listed: false` (`jihad`, `kaffarat`, `tark-lillah`), and `jabr-al-khatir` was not returned. Most candidates sit inside an existing topic, often as a theme. Only التعزية and سقي الماء have no topic or theme, and I found no verified text for them.

### Cited Findings
- **Where the list lives.** DO topics are at [taxonomy.yaml:146-249](backend/prisma/taxonomy/taxonomy.yaml). The `side: DO` count is 81. `tark-lillah` is `listed: false` (line 151); `jihad` (233) and `kaffarat` (235) are `hidden: true`.
- **The public list.** `GET /v1/good-deeds?lang=ar` returns `meta.total = 77`, 4 pages of 20. — [API](https://thekra.vercel.app/v1/good-deeds?lang=ar)
- **Slugs with public quote counts** (default grades SAHIH/HASAN), in taxonomy order: tawhid 45, ikhlas 60, tawba 101, sabr 167, muhasaba 26, sidq 35, muraqaba 80, tawakkul 62, khawf-raja 167, shukr 56, zuhd 157, tawadu 30, mahabbat-allah 41, sunna 54, wara 31, salamat-sadr 2, husn-khuluq 89, haya 15, kaff-al-ghadab 11, ightinam-waqt 126, salah 53, adab-salah 39, salat-fi-jamaah 74, nawafil 160, jumua 35, tahara 47, zakah 31, sadaqah 170, siyam 97, hajj 32, quran 121, dhikr 405, dua 155, salat-ala-nabi 13, hifz-al-lisan 59, kalam-tayyib 38, islah-bayn-nas 19, tathabbut 4, nasiha 11, amr-maruf 45, birr-al-walidayn 44, silat-ar-rahim 55, husn-ishra 58, nafaqa-ahl 56, nikah 12, kafalat-yatim 43, haqq-jar 22, ikram-dayf 25, qada-hawaij 52, satr-muslim 10, hubb-fillah 78, afw 25, amana-wafa 34, adl 30, salam 68, iyadat-marid 66, imatat-adha 9, rahma-khalq 73, taawun 16, kasb-halal 47, samaha 26, iqtisad 22, talab-ilm 27, nashr-ilm 30, nashr-khayr-raqami 0, silah-raqamiya 0, ghadd-basar 6, iffa 12, dhikr-akhira 275, iman-ghayb 3, adab-taam 77, adab-safar 40, adab-libas 24, adab-masjid 35, adab-majlis 28, tawqir-kibar 7, taat-wulat 47. — [API pages 1–4](https://thekra.vercel.app/v1/good-deeds?lang=ar&page=1&limit=20)
- **Theme counts** came from `GET /v1/good-deeds/{slug}/quotes?limit=1` (`meta.themes`). Theme definitions are in [topic-themes.yaml](backend/prisma/taxonomy/topic-themes.yaml).
- **Content rules that apply:** listing pages show only SAHIH/HASAN, there are no invented ids, and a sahihayn text is linked only when it truly relates to the topic. — [PROJECT_GUIDE.md:58-95](docs/guide/PROJECT_GUIDE.md)

**Candidate → existing content:**

| Candidate | Topic (slug, public texts) | Theme / sample verified text | Existing template or act |
|---|---|---|---|
| عيادة المريض | `iyadat-marid` «عيادة المريض واتباع الجنائز», 66 | iyada-marid 21; 02482181 (SAHIH, Thawban «خرفة الجنة»); 731574e4 (HASAN, «من عاد مريضا أو زار أخا له في الله») | template `iyadat-marid` = sick list of `silat` |
| اتباع الجنائز | same `iyadat-marid` | iyada-janaza 10; ba98c767 «من شهد الجنازة… قيراط» SAHIH; fad47e6c «من تبع جنازة فله قيراط» SAHIH; 0280c691 «حق المسلم خمس» SAHIH | none |
| زيارة القبور | no topic of its own; template linked to `zuhd` (157) | zuhd-mawt «ذكر الموت وقصر الأمل» 17; 2ec98004 (Muslim 976, SAHIH: the Prophet ﷺ visits his mother's grave) | preset `ziyarat-qubur` |
| إطعام الطعام | no topic; listed in `sadaqah`'s targhib anchors (taxonomy.yaml:176); also `ikram-dayf` 25 | 25549657 (Bukhari 6236 «تطعم الطعام وتقرأ السلام», SAHIH); 91f5ea26 «أفشوا السلام وأطعموا الطعام» SAHIH | none |
| الإصلاح بين الناس | `islah-bayn-nas`, 19 | islah-fadl 19 | none |
| زيارة الأخ في الله | `hubb-fillah`, 78 | hubb-ziyara «زيارة أهل الخير ومجالستهم» 12; 257d186a (SAHIH, «زار أخا له في قرية أخرى») | `tafaqqud-sadiq` = friends list of `silat` |
| التعزية | none | none; search «التعزية» gave 1 unrelated hit, «من عزى» 0 | none |
| قضاء الحوائج | `qada-hawaij`, 52 | hawaij-qada 12, hawaij-musir 7, hawaij-shafaa 6 | none |
| كفالة اليتيم | `kafalat-yatim`, 43 | yatim-ihsan 27, yatim-armala 4 | none |
| الهدية | no topic | 32fcd478 «تهادوا تحابوا» (HASAN, HadeethEnc, al-Adab al-Mufrad 594); f560e93b (Bukhari 2595, gift to the nearest neighbour, SAHIH). Their topic links are not visible in the public detail payload | none |
| إفشاء السلام | `salam`, 68 | salam-ifsha 24, salam-musafaha 18 | catalog habit `salam` (deed-schedules.yaml:228); not periodic |
| سقي الماء | none | search «سقي الماء» 0 hits («سقى/سقي» match noise); `rahma-khalq` has theme rahma-bahaim 6 (contents not checked) | none |
| إماطة الأذى | `imatat-adha`, 9 (both themes shown belong to the paired sin side) | none checked | none |
| الصدقة | `sadaqah`, 170 | sadaqah-tamra 4, sadaqah-karam 20, … | preset `sadaqah` |
| صيام الاثنين والخميس | `siyam`, 97 | 54cb1111, 28b92310, 94348d8b (SAHIH) | preset `ithnayn-khamis` |
| صيام ثلاثة أيام من كل شهر | `siyam` | siyam-thalatha 5; c7bee0d9 «أوصاني خليلي بثلاث» SAHIH; 59504dff SAHIH | preset `ayyam-bid` (13–15 Hijri) |
| سنن الجمعة | `jumua`, 35 | jumua-fadl 17, jumua-ghusl 13, jumua-khutba 2; 324e46d7 HASAN | occasion `jumua`; template `kahf-jumua` (no evidence, not offered) |

Sources: [taxonomy.yaml lines 157, 173, 176, 187, 198, 202, 203, 205, 209, 210, 211, 212](backend/prisma/taxonomy/taxonomy.yaml); [topic-themes.yaml:63-70, 86-90, 128-133, 151-155, 212-215, 226-229, 232-234, 284-286, 352-354, 417-418, 435](backend/prisma/taxonomy/topic-themes.yaml); `GET /v1/quotes?q=…` and `GET /v1/quotes/{id}` at [thekra.vercel.app/v1/quotes](https://thekra.vercel.app/v1/quotes?lang=ar).

### Inferences
- **Strong candidates for new presets** (a topic with enough verified texts and a natural rhythm): اتباع الجنائز (on demand, as a theme of `iyadat-marid`), إطعام الطعام (under `sadaqah`), كفالة اليتيم (monthly), قضاء الحوائج, زيارة الأخ في الله (already covered by the friends list), and سنن الجمعة (weekly, Friday). Each would need a new `kind: periodic` template in deed-schedules.yaml with verified public evidence ids. The backend test at `practice-catalog.spec.ts:136-142` refuses a template in `PERIODIC_ACTS` with empty evidence.
- **Weak candidates:** التعزية and سقي الماء have no topic, no theme and no text I could find. Under the "verified texts only" rule they cannot ship until texts are classified.
- **الهدية:** verified texts exist, but there is no topic page to link to.
- **Topic size and rhythm:** الإصلاح بين الناس and إماطة الأذى have small topics (19 and 9 texts) and no natural rhythm. They are on-demand, like visiting the sick.

### Gaps
- The `relatedGoodDeeds` field was empty in every `/v1/quotes/{id}` response I fetched. So I could not confirm from the API which topic a single quote is linked to; topic membership comes only from the per-topic counts and themes.
- The `?q=` search matches loosely (for example «عزى» matched «العزيز»), so a zero or noisy result is not proof that no text exists.
- `jabr-al-khatir` (taxonomy.yaml:249) is a DO row but not in the public 77. I did not check why.

## 5. Where the app lists presets for the user to add

### Takeaway
The mobile add list is `AddActSheet` in `PeriodicTab.tsx`. It offers every `PERIODIC_ACTS` entry not yet in use (`silat` always), then «عمل من عندك». Strings are under `habitsHub.periodic.*` in the mobile i18n. Act titles come from `PERIODIC_ACTS[].ar/en`, not from i18n.

### Cited Findings
- **`AddActSheet`.**
  - `offered = PERIODIC_ACTS.filter((a) => a.key === 'silat' || !inUse.has(a.key))`.
  - `silat` opens `/practice/kinship`; any other act opens `/practice/add?habit=<templates[0]>`.
  - The custom act opens `/practice/periodic-custom`.
  - A `Notice` shows when the limit is reached.
  
  — [PeriodicTab.tsx:262-297](mobile/src/components/practice/habits/PeriodicTab.tsx)
- **The web equivalent** filters `PERIODIC_ACTS.filter((a) => !a.circles)`. — [PeriodicView.tsx:289](frontend/src/features/practice/components/hub/PeriodicView.tsx)
- **i18n keys** (mobile ar.json, `habitsHub.periodic`): title «الأعمال الدورية», lead, add «أضف عملًا», addTitle «أضف عملًا دوريًا», empty, full «لديك {{max}} أعمال دورية، وهي الحد…», silat, silatLead, silatHint, silatLine_*, openPeople, custom «عمل من عندك», customHint, log «سجّل العمل». — [ar.json ≈2660-2690](mobile/src/lib/i18n/ar.json)
- **Tests:**
  - Mobile: `round6-hub.test.ts:182-199` (due words, `isPeriodicRule`), `navigation.test.ts:84-88, 161` (the `periodic` tab route) and `hub-strings.test.ts:68, 88` (strings). None of them lists preset names.
  - Core and backend: the preset list itself is fixed by `round6.test.ts:437-449` and `practice-catalog.spec.ts:148`.
  
  — [mobile/src/__tests__](mobile/src/__tests__)

### Inferences
Adding a new preset touches:
- the YAML template (with verified evidence);
- a `PERIODIC_ACTS` entry;
- the two tests;
- `LIMITS.periodic`, possibly, if the catalog grows past 8;
- the stale "7" comments (see §1).

No i18n key is needed per act, because names come from the catalog.

### Gaps
- I did not open `mobile/app/practice/add.tsx` beyond its header. I did not check how step 2 shows the `basis: organizational` note for periodic templates.
