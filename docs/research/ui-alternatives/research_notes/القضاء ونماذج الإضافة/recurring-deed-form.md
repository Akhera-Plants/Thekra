# Form for adding a recurring, non-daily good deed («عمل دوري») without asking for a day

Scope: the "add my own periodic act" form in Thekra (mobile), where the member names the deed and picks only how often to be reminded. Notes for the report writer; research date 2026-12-11. Web sources are app help centres, App Store listings, user reviews and NN/g. Repo facts are cited as file:line, relative to the worktree root `.claude/worktrees/ui-alternatives-research-c76f61/`.

## 1. How leading apps handle "N times per period", "every N days/weeks/months", "after last done" and goals with no fixed day

### Takeaway
There are two common patterns. One is a count per period with no day chosen (Streaks, Loop, Habitify: "3 times a week"). The other is an interval counted from the last completion (Todoist `every!`, TickTick "repeat from completion date", Tody's whole model). Calendar-style apps (Google Tasks, Apple Reminders, Structured) only offer "every N day/week/month/year" anchored to a start date. Almost every app shows a short preset list (daily / weekly / monthly / yearly) and puts "Custom" behind it, where custom is a number plus a unit. Streaks recently added tasks "with no schedule, for things you do as needed", which is a direct precedent for occasion-driven deeds.

### Cited Findings
**Streaks (iOS)**
- Its scheduling options are quoted from the listing: "Track a habit every day, on specific days, a few times a week, or every few days". It also says: "A habit can repeat daily, on chosen days, a number of times per week, fortnight, month or year, or every few days." — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- Goal periods are week, fortnight, month and year ("Set goals over a week, fortnight, month or year … 3 workouts a week"). — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- On reminders, the listing says they "arrive around when you usually complete a habit, only if it isn't done yet". The app learns the time, so the user does not pick a day. — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- Version 11.6 added "Tasks with no schedule, for things you do as needed". — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- A 2018 review describes "N days per week or per month" without fixed days, set up for habits that get disrupted by travel. — [leancrew: A few weeks with Streaks](https://leancrew.com/all-this/2018/10/a-few-weeks-with-streaks/)

**Loop Habit Tracker (Android, open source)**
- Loop supports schedules beyond daily, such as "3 times per week or every other day". — [Loop README](https://raw.githubusercontent.com/iSoron/uhabits/dev/README.md); [F-Droid](https://f-droid.org/packages/org.isoron.uhabits/) (it adds "one time every other week")
- For "X times per week", the developer says the user does not pick weekdays and "the app will figure it out by itself" from check-ins. A once-a-week reminder only reappears the following week after it is done, and the user can restrict which days a reminder may appear on. — [GitHub discussion #689](https://github.com/iSoron/uhabits/discussions/689) (summarised via search; the exact wording was not fetched)

**Habitify**
- A weekly habit is set as "[number] [unit] per week". Reminders keep firing on the scheduled days "until the goal per week is completed". If the weekly goal is missed, the week scores 0 success days. — [Habitify help: track a weekly habit](https://intercom.help/habitify-app/en/articles/9728009-track-a-weekly-habit) (seen in search snippets; the page returned 404 when fetched directly)
- In user feedback, people ask for an "x days cycle" and for "goal without days or interval setup". This shows demand for goals with no fixed day. — [Habitify feedback: x days cycle](https://feedback.habitify.me/p/x-days-cycle-as-an-alternative-to-weekly-habits); [goal without days](https://feedback.habitify.me/p/goal-without-days-or-interval-setup)

**Todoist**
- `every` counts the next date from the task's date and `every!` counts it from the completion date. Example given: "every! 2 months" repeats two months after the day the task is completed. "every other week", "every 3 months" and "every quarter"/"quarterly" are also accepted. — [Todoist: Introduction to recurring dates](https://www.todoist.com/help/articles/introduction-to-recurring-dates-YUYVJJAV)
- The web Repeat menu shows Daily, Weekly, Monthly, Yearly and Custom. Custom has "Based on" (every / every!), "Every", "On" and "Ends". — [Todoist: Introduction to recurring dates](https://www.todoist.com/help/articles/introduction-to-recurring-dates-YUYVJJAV)
- If a completion-based task is overdue and then completed, the next date is counted from the completion. — [Todoist: Complete a task with a recurring date](https://www.todoist.com/help/articles/complete-a-task-with-a-recurring-date-dmI6SVqdP)

**TickTick**
- The user picks an "N days/weeks/months" interval and can then choose to repeat from the completion date instead of the due date. This is from 2013 blog posts, so current labels were not verified. — [TickTick blog (2013)](https://blog.ticktick.com/2013/10/29/repeat-your-tasks-upon-completion-date/); [TickTick blog](https://blog.ticktick.com/?p=107)

**Tody (home cleaning)**
- Each task has "its own realistic frequency". Due-ness is "how far a task is along that interval since you last completed it". Tiles have a "color-coded dueness indicator" (green "can wait", red "overdue"), and cards say "Due in 8 days" or "5 days overdue". The Today list holds only due tasks. — [todyapp.com](https://todyapp.com/)
- The developer says tasks are managed "by indicators of actual need rather than arbitrary dates", with no deadlines and notifications optional. — [App Store: Tody](https://apps.apple.com/app/id595339588)
- One reviewer complains that a weekly task done a day late "starts it again for another 7 days", so it drifts from Monday to Tuesday. They wanted fixed weekdays. This is the known trade-off of counting from the last completion. — [App Store: Tody (user review)](https://apps.apple.com/gb/app/tody/id595339588?l=de)
- A review describes a progress bar whose last third means "overdue". — [MobileSyrup review](https://mobilesyrup.com/2019/07/14/tody-cleaning-review/)

**Google Tasks**
- "Repeats every" takes a number and a unit (day, week, month or year). The end can be Never, On a date, or after N occurrences. — [Google support: Manage repeating tasks](https://support.google.com/tasks/answer/12132599?hl=en)

**Apple Reminders**
- Repeat → Custom → a Frequency (Daily/Weekly/…) plus "Every N". For example, Daily every 30 gives a 30-day cycle. Community reports say "every 2 weeks on chosen days" is unreliable, and a possible iOS 26.2 regression affects weekday repeats. — [Apple Community: every 30 days](https://discussions-kr-prz.apple.com/thread/254600766); [fortnightly specific days](https://discussions-jp-prz.apple.com/thread/256111461); [iOS 26.2 thread](https://discussions-jp-prz.apple.com/thread/256218540) (community sources, not official documentation)

**Structured**
- Repeats are Daily, Weekly or Monthly, with an interval adjusted by plus/minus buttons (for example, every 2nd, 3rd or 56th day). Yearly is "monthly every 12 months". There is no "last Thursday" rule. — [Structured help: recurring tasks](https://help.structured.app/categories/tasks-inbox/create-recurring-tasks)

**Interval-since-last-done niche apps** (they confirm the pattern exists as a product category)
- ReDo Loop's "Relaxed" mode restarts the interval after completion. Interval Task Tracker "never starts the interval countdown until the task is actually executed". Recurrence has a "From Last Completion" repeat type. Sometime sorts by "Last Done". — [ReDo Loop](https://apps.apple.com/app/id6741483262); [Interval Task Tracker](https://apps.apple.com/ky/app/interval-task-tracker/id1398939684); [Sometime](https://apps.apple.com/app/id1478678326) (summarised via search)

### Inferences
- Thekra's requirement ("do not ask which day, only how often") matches the Streaks/Loop "times per period" model and the Todoist `every!`/Tody "since last done" model, not the calendar model. The calendar model is what the current form uses: a weekday picker and a day of the month.
- The common preset shape is 3–5 named chips plus "Custom → number + unit". Units are days, weeks or months. Years add little for deeds and Hijri yearly occasions already have their own rules.
- Counting from the last completion causes drift, as the Tody complaint shows. For deeds with no fixed day, drift is the desired behaviour: a visit done early should push the next reminder later. The complaint applies only to people who want fixed weekdays, and the owner has ruled fixed days out.

### Gaps
- I found no official documentation of the frequency options for Way of Life, Fabulous or Finch. Finch has a "Focus" area for repeating goals according to a developer reply, but its period options are unverified. These three apps should not be cited for specific presets.
- Current TickTick labels were not verified. The only sources are 2013 blog posts.
- I could not confirm whether Tody offers fixed intervals in the UI as presets or only as a number picker.

## 2. Reminders for deeds that happen when an occasion arises (visiting the sick, following a funeral)

### Takeaway
No app found uses a fixed schedule for "as needed" items. Streaks adds them as tasks with no schedule, and Tody makes notifications optional and shows need rather than deadlines. The evidence on guilt points against overdue counters and nagging. For occasion deeds the best default is no scheduled reminder plus an easy way to log one. An optional gentle check-in, at most monthly, can be offered and should be worded as an invitation, with no "overdue" state. This is the opposite of the current default, which is a monthly reminder on the 1st.

### Cited Findings
- Streaks added "Tasks with no schedule, for things you do as needed" (v11.6). — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- Streaks reminders fire "only if it isn't done yet". — [App Store: Streaks](https://apps.apple.com/us/app/streaks/id963034692)
- Tody manages tasks by "actual need rather than arbitrary dates", with no deadlines and notifications optional. — [App Store: Tody](https://apps.apple.com/app/id595339588)
- A 2025 UCL-led study (British Journal of Health Psychology) of negative social posts about five fitness apps found users reporting shame, irritation at logging notifications, and motivation "driven by guilt" rather than intrinsic enjoyment. The sample was negative posts only, so it cannot show the overall balance of harm and benefit. Sources disagree on the sample size (about 14,000 vs 58,881 posts). — [UCL News, Oct 2025](https://www.ucl.ac.uk/news/2025/oct/emotional-strain-fitness-and-calorie-counting-apps-revealed); [EurekAlert release](https://www.eurekalert.org/news-releases/1102616)
- Finch's help centre describes "gentle reminders" and a design that is "both structured and flexible". — [Finch help: Our Approach to Self Care](https://help.finchcare.com/hc/en-us/articles/37935669335309-Our-Approach-to-Self-Care)
- Thekra already treats visiting the sick as on-demand for named people. A sick person is reminded every `SICK_VISIT_EVERY_DAYS = 2` days until visited, then is no longer due (`packages/practice-core/src/kinship.ts:22-23`, `:118-129`).
- The current trial form gives an occasion deed (`rhythm: 'onEvent'`) a monthly reminder on the 1st and shows the hint «لا موعد ثابتًا لهذا العمل، فجعلنا تذكيره مرة أول كل شهر. غيّره إن شئت.» (`mobile/src/lib/practice/periodic-suggestions.ts:133-144`; `mobile/app/practice/periodic-custom.tsx:118-122`; `mobile/src/lib/i18n/ar.json:83`). The deeds marked onEvent are `iyada`, `janaza`, `islah`, `ghars` and `adha` (`periodic-suggestions.ts:83-96`).
- A custom periodic act already sits outside habits, the streak and the commitment (`packages/practice-core/src/periodic.ts:15-16`, `:86-92`).

### Inferences
- **Occasion deeds** (عيادة المريض، اتباع الجنائز، الإصلاح بين الناس، إماطة الأذى، الغرس): default to «بلا تذكير». The act stays in the list with a one-tap «سجّلت» button, so the member can log it when it happens. Offer one optional gentle check-in, «ذكّرني به مرة في الشهر», worded as a prompt to notice («هل مررت بمريض تزوره هذا الشهر؟»). It should never say «فاتك» or «متأخر», and it should never show a red or overdue state.
- **Deeds the member initiates** (زيارة أخ في الله، الهدية، صدقة السر، إطعام الطعام): an interval counted from the last time is the most natural fit. If the member logged it 10 days ago and chose «كل أسبوعين», the next nudge comes in 4 days. Doing it early never produces a reminder for something already done, which matches Streaks' "only if it isn't done yet".
- **Guilt guards:**
  - no overdue counter;
  - no repeated nag for a missed cycle (a missed cycle silently rolls to the next);
  - one notification per due point;
  - phrasing as an invitation, not a debt;
  - no streak, as is already the case.
- The existing "since last time" logic for people (`kinship.ts:139-165`, `lastContactedOn`) shows the owner already accepts this model for صلة الرحم. Extending it to custom acts is consistent with that choice.

### Gaps
- I found no controlled study comparing guilt-based and gentle reminder designs in habit apps. The evidence is qualitative.
- There is no published data on how often users turn off "as-needed" reminders.

## 3. Natural Arabic wording for the interval choices and the reminder question

### Takeaway
Use the member's voice for the choice («ذكّرني به») or the app's voice for the heading («نذكّرك به»), then short chips: «كل أسبوع»، «كل أسبوعين»، «كل شهر»، «كل ثلاثة أشهر»، «مدة أخرى». Add «بلا تذكير» for occasion deeds. Avoid «أسبوعيًا/شهريًا» adverbs, which sound like fixed calendar slots, and «حسب ما أحدّد», which is long and stiff. Add one muted line, «نحسب المدة من آخر مرة سجّلته فيها», so the member knows no day is fixed.

### Cited Findings
- The current Arabic strings in `mobile/src/lib/i18n/ar.json` (`habitsHub.custom`) are:
  - «يتكرر» for the rhythm heading;
  - «أسبوعيًا / كل عدة أيام / شهريًا» for the rhythm choices;
  - «كل كم يومًا؟ (2 إلى 365)» for the number of days;
  - «أي يوم من الشهر؟ (1 إلى 28)» for the day of the month;
  - «التذكير» for the reminder heading;
  - «مثل: زيارة جدتي» as the name placeholder;
  - «اختر موعدًا لا يكون كل يوم.» as the error;
  - «عمل خير تحب أن تذكّرك به في موعده.» as the lead line. — [repo] `mobile/src/lib/i18n/ar.json` (key `habitsHub.custom`, around line 2791)
- The suggestion rhythm words already use the target register: «مرة في الأسبوع»، «مرة في الشهر»، «حين يمرض من تعرف»، «حين تقع»، «حين تراه»، «حين يتيسّر». — `mobile/src/lib/i18n/ar.json:85-100`
- Todoist and Google use "every N unit" phrasing ("every 3 months", "Repeats every"), which maps directly to «كل …». — [Todoist](https://www.todoist.com/help/articles/introduction-to-recurring-dates-YUYVJJAV); [Google Tasks](https://support.google.com/tasks/answer/12132599?hl=en)

### Inferences (proposed copy; plain MSA, no calques)
| Place | Proposed Arabic | Why |
|---|---|---|
| Section heading | «متى نذكّرك به؟» is not suitable because it implies a day. Use **«كم مرة نذكّرك به؟»** | It asks about frequency, not a day |
| Chips (single choice) | **«كل أسبوع»** · **«كل أسبوعين»** · **«كل شهر»** · **«كل ثلاثة أشهر»** · **«مدة أخرى»** | Short, parallel and spoken-natural. «كل أسبوعين» is the normal dual. Avoid «نصف شهري» and «فصليًا» |
| Occasion deeds only, first chip | **«بلا تذكير»** with the helper «تسجّله حين يحدث» | States plainly that nothing will ring |
| Custom row («مدة أخرى») | «كل [ 3 ] [أيام \| أسابيع \| أشهر]» | Number stepper plus unit segment, as in Todoist, Google and Structured. Arabic number agreement: show the unit as a segment label and let the summary line agree («كل ٣ أيام»، «كل ١٠ أيام»، «كل ١١ يومًا»), using the app's plural helper |
| Muted line under the chips | **«نحسب المدة من آخر مرة سجّلته فيها.»** | Explains the no-fixed-day behaviour in one sentence |
| Time row heading | **«في أي وقت؟»** (keep the existing SlotsEditor) | The time is still useful; the day is not asked |
| Gentle check-in for occasion deeds (optional toggle) | «ذكّرني مرة في الشهر» | Optional, never the default |
| Notification copy (interval deed) | «مضى أسبوعان على آخر زيارة لأخيك في الله» or a softer generic form: «حان وقت «{{act}}» إن تيسّر لك» | Invitation, no blame. «إن تيسّر» removes the sense of debt |
| Notification copy (occasion check-in) | «هل مرّ بك هذا الشهر مريض تعوده؟» | Prompts noticing rather than demanding |
| Avoid | «أسبوعيًا/شهريًا» (implies a fixed calendar slot), «حسب ما أحدّد» (stiff), «متأخر/فاتك» (guilt), «تكرار مخصّص» (a calque of "custom recurrence") | — |

### Gaps
- I found no published Arabic UI corpus (Thmanyah or Al Jazeera apps) with recurrence strings to cite. The wording above is an editorial proposal, to be checked against the owner's copy-quality rule.

## 4. Thekra's current custom periodic form: existing rule kinds and what "after last done" would need

### Takeaway
The form offers three rhythms: weekly with weekday chips, every N days (2–365) anchored to today, and a day of the month (1–28). It always asks for a day, except in "every N days". The rule kinds already in core can express "every week/2 weeks/month/3 months, no day asked" by anchoring to today. "After last done" cannot be expressed: rules are pure functions of the date and never see logs. It needs a new rule kind plus a "next due" function that reads the last log, as `kinship.ts` already does for people.

### Cited Findings (repo, read only)
**Rule kinds in `packages/practice-core/src/rules.ts`**
- `daily` (:11), `weekdays{days}` (:12), `everyNDays{n, anchor}` (:13-14, with no occurrence before the anchor), `everyNWeeks{n, weekday, anchor}` (:15-16), `monthlyDay{day 1–28}` (:17-18), `hijriMonthDays{days}` (:19-20), `hijriYearly{month, day}` (:21-22) and `hijriWindow{month, fromDay, toDay}` (:23-24).
- Limits are `MAX_EVERY_N_DAYS = 3650` and `MAX_EVERY_N_WEEKS = 520` (:33-34). Validation is at :51-89.
- `matches(rule, date, hijriOffset)` decides due-ness from the date alone (:102-131). `everyNDays` is `diffDays(anchor, date) % n === 0` (:109-112). `isDue`, `occurrences` and `nextOccurrences` (:139-175) take no log or last-done input.
- There is no `everyNMonths` kind. "Every 3 months" can only be approximated as `everyNDays` with n = 91.

**Periodic acts in `packages/practice-core/src/periodic.ts`**
- `NewCustomPeriodic` (:130-140) requires a rule and at least one reminder slot ("the first rings on each due day").
- `isPeriodicRule` (:142-148) rejects `daily`, all 7 weekdays and `everyNDays` with n = 1.
- `createCustomPeriodic` (:150-176) validates the rule and builds a plan with `unit: 'times'`, `amount: 1`, `activeDaysPerWeek: 1`.
- A custom act is outside the streak and commitment (:15-16, :86-92).

**The form, `mobile/app/practice/periodic-custom.tsx`**
- The header comment (:1-11) says the form takes a name, a rhythm that is not daily (weekly days, every n days, or a day of the month) and reminder times.
- The default slot is `['20:00']` (:63). `save()` is at :68-97.
- The rhythm segment uses `CUSTOM_RHYTHMS` (:116), and the onEvent hint is at :118-122.
- The rhythm inputs are a `WeekdayPicker` for weekly (:123-124), a number field for every n days (:125-133) and a number field for the day of the month (:134-142).
- Reminders use `SlotsEditor` (:146-151). A fixed (Hijri or فريضة) rule is shown in words with no picker (:109-114).

**The rhythm helpers, `mobile/src/lib/practice/hub-view.ts`**
- `CUSTOM_RHYTHMS = ['weekly','everyNDays','monthly']` (:327-329).
- `customRule` (:341-351) builds `weekdays`, `everyNDays{n, anchor: today}` (n 2–365, :347-348) or `monthlyDay`.
- `customRhythmOf` (:353-360) drops the anchor, so editing and saving re-anchors an every-N-days act to the edit day.
- New acts open on weekly with today's weekday and n = 3 (:355).

**Suggestions, `mobile/src/lib/practice/periodic-suggestions.ts`**
- `SuggestionRhythm = 'weekly' | 'monthly' | 'onEvent'` (:30-31). The 16 suggestions are at :82-100.
- `suggestionPrefill` (:137-145) opens weekly on Friday and monthly on the 1st. An onEvent deed is turned into a monthly reminder on the 1st (:143).
- `FORM_RULE_KINDS = weekdays | everyNDays | monthlyDay` (:147). `fixedRuleOf` (:153-156) keeps any other kind (Hijri) unchanged.

**The existing "since last time" logic (people only), `packages/practice-core/src/kinship.ts`**
- `Relative.lastContactedOn` (:34) and `history` (:35-36).
- `KINSHIP_KINDS` is `everyNDays | everyNWeeks | weekdays` (:42).
- `nextDue(rel, today)` (:139-165) returns "never contacted → today", "everyNDays: last contact + n" and "everyNWeeks: last + 7n moved to the rule's weekday".
- `dueList` (:174-195) puts people into overdue, this week or later.

### Inferences: mapping the recommended choices to rules
| Choice | With existing kinds (calendar-anchored, no day asked) | Notes |
|---|---|---|
| «كل أسبوع» | `everyNDays{n:7, anchor: today}`; `everyNWeeks{n:1, weekday: weekday(today), anchor: today}` is equivalent | The day is implied (the creation day), not asked |
| «كل أسبوعين» | `everyNDays{n:14, anchor: today}` | |
| «كل شهر» | `monthlyDay{day: min(dayOfMonth(today), 28)}` or `everyNDays{n:30}` | `monthlyDay` stays on the same date. `everyNDays 30` drifts about 5 days a year |
| «كل ثلاثة أشهر» | Only `everyNDays{n:91}` | An exact calendar version would need a new `everyNMonths` kind |
| «مدة أخرى» (days/weeks/months) | days → `everyNDays`, weeks → `everyNDays{7n}` (or `everyNWeeks`), months → `everyNDays{30n}` (approximate) | n ≥ 2 days to stay periodic |
| «بلا تذكير» | No rule kind fits: `createCustomPeriodic` requires a non-daily rule and at least one slot (`periodic.ts:134-136`, `:159`) | Needs either a new `asNeeded`/`onEvent` kind or a plan with no reminder slot, which is not allowed today |
| **«من آخر مرة» (after last done)** | **Not expressible.** `matches()` is date-only (`rules.ts:102-131`) | **Needs a new rule**, see below |

**What "after last done" would need** (proposal only; no code was changed):
1. Add a new kind to `Rule` (`rules.ts:10-24`), for example `{ kind: 'afterLastDone'; n: number; unit: 'day' | 'week' | 'month' }`, with checks in `validateRule` (`:51-89`) and a branch in `isPeriodicRule` (`periodic.ts:143-148`).
2. Because `matches`, `isDue`, `occurrences` and `nextOccurrences` take no history, the kind needs a separate `nextDueAfter(rule, lastDone, today)` that reads the plan's latest log. Notification scheduling must also re-plan after every log. `kinship.ts` `nextDue` (:139-165) is the model to reuse: never done → due today (or today + n), otherwise last + n.
3. Every caller that expands rules by date (calendar views, "due today", the reminder scheduler) must handle this kind. Grep all `occurrences(`/`isDue(` consumers before changing anything; this is a shared core contract change.
4. Alternative with no new kind: keep `everyNDays` and re-anchor `anchor` to the log date whenever the member logs. The form already re-anchors on edit (`hub-view.ts:348`). This is cheaper but mutates the rule on each log, which needs a sync and conflict check.

### Gaps
- I did not read the notification scheduler or the "due today" consumers, so the exact list of call sites affected by a new rule kind is not established here.
- Whether the backend stores and validates `Rule` JSON with the same `validateRule`, which would make a new kind a backend change too, was not checked.

---

### Recommended form (for the report writer; derived from sections 1–4)
1. **«اسم العمل»**: free text, prefilled from the suggestion. Keep the placeholder «مثل: زيارة جدتي».
2. **«كم مرة نذكّرك به؟»**: single-choice chips. The default is the suggestion's rhythm (weekly deeds «كل أسبوع», monthly deeds «كل شهر»). For a blank custom act the default is «كل أسبوع», the most common value, following NN/g: "pre-populate fields with the most common value" ([NN/g: The Power of Defaults](https://www.nngroup.com/articles/the-power-of-defaults/)).
   - Choices: «كل أسبوع»، «كل أسبوعين»، «كل شهر»، «كل ثلاثة أشهر»، «مدة أخرى».
   - Occasion deeds add **«بلا تذكير»** first and select it by default.
   - «مدة أخرى» reveals a stepper (2–365) and a unit segment «أيام | أسابيع | أشهر».
   - A muted line under the chips reads: «نحسب المدة من آخر مرة سجّلته فيها.»
   - No weekday picker and no day-of-month field.
3. **«في أي وقت؟»**: the existing SlotsEditor with one slot (20:00 or the prayer-anchored default). It is hidden when «بلا تذكير» is selected.
4. For occasion deeds only, an optional switch «ذكّرني مرة في الشهر», off by default.
5. Primary button «احفظ العمل»; secondary «إلغاء».
6. Behaviour:
   - No overdue state and no repeated nag; a missed cycle rolls forward silently.
   - Logging early pushes the next reminder, which needs `afterLastDone` or re-anchoring.
   - Saved Hijri and فريضة rules keep their fixed display, as today.
