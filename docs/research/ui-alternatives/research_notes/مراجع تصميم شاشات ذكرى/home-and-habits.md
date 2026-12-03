# Home / Today hub and Habit screens: reference products for Thekra (ذكرى)

Research date: 2026-12-03. Method: product pages, App Store listings (text, release notes, reviews), vendor help centres and design posts that were actually opened. **Limit on evidence:** WebFetch returns page text only, so App Store screenshot *images* could not be viewed. Where a note says "listing says", it is the developer's text or a release note, not something seen in a screenshot. Headspace's and Finch's own help-centre articles returned HTTP 403, and Habitify's streak and pause articles returned 404. Those claims rely on search-result summaries of those pages and are marked as such.

---

## 1. How do reference apps structure the first screen and the daily list?

### Takeaway
The better apps put **one primary object at the top of Today and arrange the rest by time of day**, not by feature: Headspace by morning/afternoon/night, Things 3 with calendar events on top and a separate «This Evening» block, stoic. as morning preparation → day → evening review. Muslim apps put the **next-prayer countdown plus one-tap prayer check-off** at the top. For Thekra this suggests «نص اليوم» as the single hero, then the day's list grouped by prayer-time bands (after Fajr … after Isha), not a grid of equal feature tiles.

### Cited Findings
**General wellbeing / productivity**
- Headspace: user research led the team to "strip away that complexity" of category tabs and make **Today** the focal point, which "facilitates one-tap access to activities of varying lengths for morning, afternoon, and night" "without bringing up specific categories". Explore holds the depth: "simplicity at the surface… incredible depth of content underneath." (Apple "Behind the Design", 5 Jun 2023, older but still the stated rationale) — [Apple Developer](https://developer.apple.com/news/?id=fkfnhq8u)
- Headspace refreshed Today again in June 2026. Per the help-centre title and search summary, a "Your Essentials" view "brings back a checklist-style layout" with Today's Meditation, The Wake Up and a one-minute breathing exercise in one place. The page itself returned 403, so this is from the search summary — [Headspace Help (search summary)](https://help.headspace.com/hc/en-us/articles/51443842967195-Refreshed-Today-Tab-Experience-June-2026)
- Headspace's warmth principle: "An app that feels warm, friendly, and easy to use can provide approachable support for tough issues", and "Demystification is a word we use a lot." — [Apple Developer](https://developer.apple.com/news/?id=fkfnhq8u)
- Things 3 Today: "Calendar events now display together with your to-dos, giving an outline of your schedule". Events sit grouped at the top, to-dos below, and **This Evening** is a separate section for to-dos you can only do later, for example once home. — [Cultured Code features](https://culturedcode.com/things/features/)
- Things 3 detail page: an opened to-do "becomes a clean white page", with optional fields (tags, deadlines) "tucked away until you need them"; "There are no distractions here, it's just you and your thoughts." — [Cultured Code features](https://culturedcode.com/things/features/)
- stoic. (journaling): the day has three phases. Morning is "a personalized daily planner" (notes and to-dos), mood tracking and short exercises happen during the day, and the evening uses a habit tracker to "review your actions". Release notes are dated Oct–Nov 2026, so the app is actively maintained. — [App Store: stoic.](https://apps.apple.com/us/app/stoic/id1312926037)
- Finch: the morning check-in sends the pet exploring, and it "returns in the evening with stories to share after your gratitude moment", so morning and evening are the two anchors of the day. — [App Store: Finch](https://apps.apple.com/app/1528595748)
- Bearable: the dashboard is customisable "with the ability to reorder and toggle sections", and a "Day 1 Complete" summary recaps what was logged. — [ScreensDesign: Bearable](https://screensdesign.com/showcase/bearable-symptom-tracker)
- Streaks: up to 24 tasks, "across four pages of six", so its Today is a paged fixed grid. The listing gives the capacity; the visual grid was not seen. — [App Store: Streaks](https://apps.apple.com/us/app/id963034692?l=en-us)

**Muslim apps**
- Muslim Habits Tracker: the Today screen checks off the five prayers with one tap and records whether each was on time, in jamaah or at the mosque. It has a live countdown to the next prayer, also on the Lock Screen and Dynamic Island (v2.3), and a header showing today's and this week's progress (v2.2). — [App Store: Muslim Habits Tracker](https://apps.apple.com/app/id6741549316)
- Muslim Pro: per its help centre (search summary), the new Today page shows prayer time and the tracker prominently at the top. Its iOS widget lets premium users tick a prayer from the home-screen widget ("tapping the checkmark will mark the prayer as tracked"). — [Muslim Pro Help: iOS widget](https://support.muslimpro.com/hc/en-us/articles/32272726823961-Homescreen-Updated-Widget-iOS). The guide page I opened ([Muslim Pro guide](https://support.muslimpro.com/hc/en-us/articles/49726715851545-Guide-to-the-Updated-and-Enhanced-App)) rendered only navigation, so the Today-page claim is unverified beyond the search summary.
- Athan Pro: v4.6.7 says "You can now mark completed prayers directly from the main screen" and "Refined layout and clearer interactions". v4.7.0 «Gardens of Jannah» lets you log prayers to grow a "Tree of Faith" / "virtual garden". Latest version 4.8.7 is dated "Nov 26" (year not shown). — [App Store: Athan Pro](https://apps.apple.com/us/app/-/id1587151803)
- Pillars: aims to "beautify the act of Prayer" and calls itself "an elegant prayer app". It is ad-free and privacy-first, and its lock-screen widget shows the current and next prayer. A reviewer says "simple and gorgeous". — [App Store: Pillars](https://apps.apple.com/us/app/-/id1559086853)
- Quranly: the home is built around a **small daily verse goal**. A reviewer says it can be met in 10–15 minutes even at work, and the developer says it "gives you a small goal of verses" because it is about habit building. The listing gives no home-layout detail. — [App Store: Quranly](https://apps.apple.com/gb/app/quranly/id1559233786)

### Inferences
- **Borrow:** the Headspace/Things shape: one hero item (Thekra: «نص اليوم/ورد اليوم») and then a list grouped by time bands. Thekra's bands are natural ones: بعد الفجر · الضحى · بعد الظهر · بعد العصر · بعد المغرب · بعد العشاء. Things' «This Evening» maps directly onto an «المساء» block that holds محاسبة المساء.
- **Borrow:** the Muslim Habits Tracker / Athan Pro pattern of a next-prayer countdown with check-off from the main screen. For Thekra, the next prayer should be a small anchor line ("بعد العصر: …") rather than a large prayer-times widget, since Thekra is not a prayer-times app.
- **Borrow:** Things' detail page, where optional fields stay hidden until needed. This fits the habit detail page: show the habit, its anchor and its record, and tuck schedule edits away.
- **Avoid:** a home made of equal tiles for each door («ساعدني أترك معصية», «ساعدني أعمل طاعة», branches of faith). Headspace explicitly moved away from category-first navigation. The doors work better as a short labelled list or as secondary entry points below the daily text.
- **Watch:** Bearable's "reorder and toggle sections" suits power users. With only 3 habits and 8 periodic acts, Thekra probably does not need configurable sections.

### Gaps
- Not opened: Calm (Daily Calm), Ryan Holiday's Daily Stoic app (searches returned only the unrelated "stoic." app), Ummah Pro, Sajda, Hidayah, Mobbin, Screenlane and Page Flows pages. No visual description of their first screens could be verified.
- Screenshot images could not be inspected, so the exact visual hierarchy (sizes, colour, card vs list) of any app is not verified.

---

## 2. How do they handle missed days without shaming?

### Takeaway
The patterns fall into five families: **(a) skip/excused day** (Habitify Skip, Pillars and Muslim Habits Tracker period pause), **(b) pre-equipped freeze** (Duolingo, max 2), **(c) "never miss twice" rule** (Streaks 2-Day Rule, from James Clear), **(d) earned repair** (Finch Rainbow Stones, which cannot be bought), and **(e) no streak reset at all: a decaying strength score** (Loop Habit Tracker). The anti-pattern is *paid* repair (Duolingo is listed on deceptive.design). Muslim apps add a faith-specific one: **period days that are "never marked as missed"**.

### Cited Findings
- **Duolingo freeze:** a Freeze lets you "hit pause on your streak for a day", and you can equip up to two at once (an in-app state reads "0 of 2 equipped", refill 400 gems). Allowing two freezes raised relative daily active learners by +0.38%: "Instead of encouraging learners to take more days off, this change actually increased the relative number of active learners." A new streak-extend animation raised day-7 retention of new learners by +1.7%. — [Duolingo Blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- Duolingo also auto-repairs streaks broken by its own outages by "freez[ing] the target day for every learner who was affected" (Big Red Button). — [Duolingo Blog: protecting streaks](https://blog.duolingo.com/protecting-streaks-from-site-issues)
- **Paid repair as an anti-pattern:** deceptive.design lists Duolingo's paid streak repair ("If users miss a day, they can pay to 'repair' it"), entry dated 16 Aug 2022 (older). The site notes that its examples are illustrations, not findings of wrongdoing. — [Deceptive Patterns](https://www.deceptive.design/articles/when-a-user-uses-duolingo-on-a-series-of-consecutive-days-this-is-called-a-streak-if-users-miss-a-day-they-can-pay-to-repair-it)
- **Habitify Skip:** "Habitify allows you to skip a habit to protect your streak." In the UI you swipe left on a habit and choose **Skip**, or long-press a day on the Habit Progress screen. Copy: it will "wait for you to return stronger than ever tomorrow." — [Habitify: What is a Skip?](https://habitify.me/onboarding-instruction/use-skip)
- Habitify streak rules (help article, from the search summary because the URL 404'd when fetched): for weekly habits, "even if you mark a day as failed, as long as you complete the goal of the week, your streak is still counted up". **Off Mode** "will pause all your habits and protect all your streaks until you return". — [Habitify Help (search summary)](https://intercom.help/habitify-app/en/articles/6113621-learn-about-streak-in-habitify)
- Habitify users report that Skip resets the streak on weekly/monthly habits, so the edge cases are buggy — [Habitify feedback](https://feedback.habitify.me/p/skip-option-not-working-properly-for-non-daily-habits). There is also a user request for an automation "Never skip twice in a row" — [Habitify feedback](https://feedback.habitify.me/p/automation-never-skip-twice-in-a-row)
- **Streaks 2-Day Rule:** an option to "avoid missing two or more days in a row". v11.2.0 shows a "2" indicator only after a permitted miss. v11.3.4 fixed the 2-Day Rule "incorrectly break[ing] the streak in certain task days settings". — [App Store: Streaks](https://apps.apple.com/us/app/id963034692?l=en-us)
- **Never miss twice** origin: "One mistake is just an outlier. Two mistakes is the beginning of a pattern." Also "consistency does not require perfection". — [James Clear](https://jamesclear.com/second-mistake)
- **Finch:** per its help centre (403 on fetch; search summary), "If you accidentally skip a day, don't worry! You can use Rainbow Stones to repair your streak", and while paused "your streak will be safely frozen". Rainbow Stones cannot be bought, only earned through use. — [Finch Help (search summary)](https://help.finchcare.com/hc/en-us/articles/37780736136205-Understanding-Streaks). A reviewer on the App Store: "You also don't get penalized/made to feel bad if you don't complete some goals for your day." — [App Store: Finch](https://apps.apple.com/app/1528595748). Counterpoint: a Slate reviewer quit after "yet another notification from the bird telling me it missed me" (guilt-by-pet) — [Slate, Sep 2026 (search summary)](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html)
- **Loop Habit Tracker (no reset):** "Every repetition makes your habit stronger and every missed day makes it weaker". It uses a habit-strength score rather than chain reset, and supports "3 times per week or every other day" schedules. It is open source and has no account. — [GitHub: uhabits](https://github.com/iSoron/uhabits)
- **Muslim-specific pauses:** Pillars has a "Menstruation (pause) button – pause tracking and never miss out on a streak!" and a Fasting Tracker to log missed fasts and mark them made up. A reviewer says "your streak will break if you don't pray on time". — [App Store: Pillars](https://apps.apple.com/us/app/-/id1559086853). Muslim Habits Tracker Women Mode: "Period days pause prayer and fasting goals, so they're never marked as missed and your streaks stay safe". Qada fasts are tracked "without breaking your daily streak". — [App Store: Muslim Habits Tracker](https://apps.apple.com/app/id6741549316)
- **Counter-example:** Quranly users complain that a missed day resets the streak to zero, and one asks for a freeze during menses (per search summary of reviews). The listing shows "Streak Improvements" in late-2025 notes but no freeze. — [App Store: Quranly](https://apps.apple.com/gb/app/quranly/id1559233786)
- **Design guidance (opinion):** Yu-kai Chou (10 Apr 2026, updated 11 Nov 2026) says to "Design recovery-first: assume every user will miss days". He lists Grace Periods, Rest Days and Recovery Quests, says "Revival Potions must be earned, never purchased", and argues "Paid restoration… profits from user anxiety". He claims capped streaks outperform infinite ones, but **gives no data**, and he praises Apple Fitness rings (daily reset) as "dignity by design". — [Yu-kai Chou](https://yukaichou.com/gamification-analysis/streak-design-gamification-motivation-burnout/)
- **Evidence of harm:** a UCL/Loughborough study (Oct 2025) found some fitness/calorie-app users reported "shame, disappointment and demotivation". This is about the apps generally, not streaks specifically. — [UCL News](https://www.ucl.ac.uk/news/2025/oct/emotional-strain-fitness-and-calorie-counting-apps-revealed)

### Inferences
- **Borrow for Thekra's «السلسلة الرحيمة»:** combine (c) and (e). The streak does not break on one missed day ("never miss twice", Streaks-style indicator that a grace was used), and history shows a strength/consistency measure rather than a single counter that resets to zero.
- **Borrow:** Pillars / Muslim Habits Tracker period pause as a first-class, private state ("never marked as missed"). It is religiously correct (the woman is excused, not failing), and its absence is a real complaint in Quranly reviews.
- **Borrow:** Finch-style *earned* repair maps onto Thekra's **make-up deeds** (قضاء / عمل بديل). A missed day can be "covered" by a make-up act the user actually does, which is meaningful rather than currency-based. Never sell repairs (deceptive.design, Chou).
- **Borrow:** Habitify's weekly-goal logic ("complete the goal of the week") for periodic acts (الأعمال الدورية) such as fasting Monday/Thursday: judge against the period, not individual days.
- **Avoid:** guilt notifications voiced by a character ("I missed you"), per the Slate counterpoint.
- **Copy tone:** Habitify's "wait for you to return… tomorrow" and Clear's "consistency does not require perfection" have an Islamic parallel in «أحب الأعمال إلى الله أدومها وإن قل». Use real sources only, per Thekra's content rules.

### Gaps
- No exact cost for a Finch repair was found. No first-party data on whether freezes or skips change long-term retention except Duolingo's +0.38% DAU figure.
- The Habitify and Finch help pages could not be opened directly (404/403), so exact current wording is unverified.

---

## 3. How are reflection / journal prompts laid out (one question per screen vs one form)?

### Takeaway
No source I opened clearly documents a one-question-per-screen flow. The evidence shows **segmented flows** instead: Bearable uses tabs ("Mood, Symptoms, Factors") "without a single, long form", stoic. uses a morning/evening split with daily prompts, and its 2026 AI follow-ups "ask one clear question". Finch places a guided "gratitude moment" at the end of the day. For Thekra's short evening محاسبة (a few questions), a single calm page with sections is defensible. For the weekly review, a stepped flow (one section per step) fits the Bearable pattern.

### Cited Findings
- Bearable check-in: "broken into logical tabs (Mood, Symptoms, Factors, etc.)", allowing "detailed logging without a single, long form". It ends with a "Day 1 Complete" recap. — [ScreensDesign: Bearable](https://screensdesign.com/showcase/bearable-symptom-tracker)
- Bearable can log by time-of-day period (pre, AM, mid, PM), per the search summary of its support page — [Bearable support](https://bearable.app/support/common-questions/track-multiple-times-per-day-in-the-health-check-in/). A reviewer found it "more overwhelming and time-consuming the more is logged" and advises starting with a few factors (search summary) — [ChoosingTherapy review](https://www.choosingtherapy.com/bearable-app-review/)
- stoic.: offers guided journals, Daily Prompts and templates. Entries can be text, voice or photo/video. Its "Journey" lets you "revisit past entries, search by prompt, and see how your responses changed over time". Release 2026.23 (16 Nov 2026) says the on-device AI "follow-up and quote questions ask one clear question". — [App Store: stoic.](https://apps.apple.com/us/app/stoic/id1312926037)
- stoic. user feedback (search summary): prompts "sometimes re-appear for the same category", "sometimes the questions are weird", and morning/evening questions can be removed in settings. — [App Store: stoic.](https://apps.apple.com/us/app/stoic/id1312926037)
- Finch: "Guided bullet journaling prompts" for clearing the mind, tracking moments and gratitude. The evening "gratitude moment" is tied to the pet returning. — [App Store: Finch](https://apps.apple.com/app/1528595748)
- Day One: Calendar view lets you "tap on an empty date to backfill past entries"; On This Day sits at the bottom of a date's Today view. — [Day One: On This Day](https://dayoneapp.com/guides/tips-and-tutorials/on-this-day-view/)

### Inferences
- **Borrow:** stoic.'s "search by prompt / see how your responses changed" for سجلّي. Showing the *same محاسبة question* answered across weeks is a strong and uncommon view, more meaningful than a mood chart.
- **Borrow:** Bearable's "no single long form": the weekly محاسبة as 3–4 short steps with a recap at the end. A **fixed, small** question set avoids stoic.'s "weird / repeated prompt" complaints, which come from rotating prompt pools.
- **Avoid:** Bearable's overload ("more overwhelming the more is logged"). Keep the evening form to a few questions and let the user skip any.

### Gaps
- No source documented a one-question-per-screen journaling flow, for example in Daily Stoic, Calm or Day One templates. No usability data compares one-question-per-screen with a single form for these apps.

---

## 4. How do history views look (calendar, list by day, year view)?

### Takeaway
Calendars dominate. Day One uses a calendar plus On This Day across years, Bearable a calendar with severity-coloured dots and rings for a highlighted factor, Muslim Habits Tracker a combined **Gregorian + Hijri** calendar, and Sunnah Streaks a "mini calendar" with date numbers next to completion marks. Loop adds a strength graph. The Hijri calendar and "backfill by tapping a past day" are the two patterns most worth borrowing.

### Cited Findings
- Day One: "With Calendar View, you can navigate through your journal entries using an interactive calendar, and you can always tap on an empty date to backfill past entries"; combined with Journal Streaks. On This Day shows entries, photos and locations from the same date in past years in a "cleaner, more immersive layout" with "a larger focus on memory-keeping". — [Day One: On This Day](https://dayoneapp.com/guides/tips-and-tutorials/on-this-day-view/)
- Bearable calendar: symptoms appear as "dots… with the dot's colour indicating the severity", and a highlighted factor appears as "dark rings around the dates". Missing days are visible, which helps users fill gaps (search summary of Bearable support). — [Bearable support archive](https://bearable.app/support-archive/). ScreensDesign mentions a "calendar heat-map" — [ScreensDesign: Bearable](https://screensdesign.com/showcase/bearable-symptom-tracker)
- Muslim Habits Tracker: "Streaks and monthly progress are shown on Gregorian and Hijri calendars" (combined calendar is premium). You can log any day from the past week and backdate yesterday (v2.0, v2.2). — [App Store: Muslim Habits Tracker](https://apps.apple.com/app/id6741549316)
- Sunnah Streaks Pro: a "vibrant mini calendar", "Visual progress bars showing your current and best streak, and historical consistency"; calendars "now show date numbers alongside your completion marks" (v1.1.15). — [App Store: Sunnah Streaks](https://apps.apple.com/us/app/-/id6745343544)
- Loop: screenshot captions "Habit strength" and "Habit history and streaks". "Detailed graphs and statistics show you how your habits improved over time." — [GitHub: uhabits](https://github.com/iSoron/uhabits)
- Muslim Prayer Challenge markets "Weekly & Monthly Graphs" and "Streak Badges" (search summary of listing). — [App Store: Muslim Prayer Challenge](https://apps.apple.com/us/app/-/id6749324214)

### Inferences
- **Borrow:** a Hijri-first month grid for سجلّي, with the Gregorian date secondary. This is native to Thekra's domain (أيام البيض، الاثنين والخميس، عرفة، عاشوراء), and Muslim Habits Tracker shows that users value it.
- **Borrow:** Day One/Muslim Habits Tracker backfill. Tap a past day (within a window, for example 7 days) to record it. This fits merciful-streak logic.
- **Borrow:** Bearable's "ring around a day" to mark a *special* state (excused / made-up day) distinct from done/not-done. Thekra needs at least four states: done, made up (قضاء), excused (عذر), missed. A plain two-state heatmap cannot show that.
- **Borrow:** Day One's "On this day" in Hijri form ("في مثل هذا اليوم من رمضان الماضي") for سجلّي, *only if* it uses the user's own records.
- **Avoid (inferred, not sourced):** a GitHub-style 365-cell green heatmap as the main history view. With 3 habits, most cells carry little information, and the look is widely templated.

### Gaps
- I did not find a source that explicitly judges heatmaps or year views as "templated". That judgement is my inference.

---

## 5. Which common patterns read as generic, and what do better apps do instead?

### Takeaway
There is little sourced *visual* critique. What exists is about mechanics and tone: paid repair, guilt notifications and infinite counters are criticised, and dignity-preserving resets (Apple rings), strength scores (Loop) and brand-specific metaphors (Finch's bird, Athan Pro's garden, Duolingo's own animated flame) are praised or measured. Fire icons and confetti work for Duolingo because they are *its* brand mascot moment with measured lift (+1.7% D7). Copied elsewhere they read as borrowed.

### Cited Findings
- Duolingo's streak celebration is brand-specific: "Duo spins and bursts into an orange flame", with milestone-specific animations and a measured +1.7% day-7 retention for new learners. — [Duolingo Blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- Apple Fitness rings "reset daily" with layered weekly/monthly challenges: "Apple ships dignity by design". Whoop replaces streaks with a Recovery Score and "explicitly tells the user when to rest". SuperBetter frames each day as its own session. (Opinion piece, no data) — [Yu-kai Chou](https://yukaichou.com/gamification-analysis/streak-design-gamification-motivation-burnout/)
- Brand-specific metaphors in Muslim apps: Athan Pro's "Tree of Faith" / "virtual garden" — [App Store: Athan Pro](https://apps.apple.com/us/app/-/id1587151803). Pillars' "supporter birds" and Fajr theme; its stated aim is to "beautify the act of Prayer" — [App Store: Pillars](https://apps.apple.com/us/app/-/id1559086853)
- The many new 2025–26 "streak" Muslim apps (Dhikr Streak with "Streak urgency warnings", Prayway with "notified when your streak is at risk", Sunnah Streaks leaderboards and competitions) lead with streak count and social pressure (search summaries / listing). — [Dhikr Streak](https://apps.apple.com/us/app/id6761714576), [Prayway](https://apps.apple.com/app/id6759345089), [Sunnah Streaks](https://apps.apple.com/us/app/-/id6745343544)
- A Substack healthtech piece argues streak loss should never be made personally demeaning (search summary). — [Devise Substack](https://devise.substack.com/p/the-pleasure-and-pain-of-streaks)

### Inferences
- **Avoid in Thekra:** flame icons, "🔥 12" counters, confetti on check-off, "streak at risk" urgency pushes and leaderboards. They are generic, and they conflict with sincerity (إخلاص): showing off deeds and competing over worship is religiously sensitive. Thekra's comparable apps (Prayway, Sunnah Streaks, Dhikr Streak) all lead with these, so avoiding them is also differentiation.
- **Instead:** a quiet, domain-native acknowledgement. After check-off, show a one-line text (for example a short authenticated dua or «تقبّل الله»), with no animation burst. Express consistency as words ("ثابت هذا الأسبوع") or a calm Hijri grid, not a large number.
- **Avoid:** a row of equal stat cards (streak / total / best / rate). None of the reviewed better apps lead with that. Headspace leads with one action, Things with the list, Muslim Habits Tracker with prayers plus a small progress header.

### Gaps
- No public design teardown, from Mobbin or elsewhere, was opened that explicitly labels these visual patterns as "AI-looking". That part of the question is answered by inference from product choices, not by a cited critique.

---

## 6. Prayer-time-anchored scheduling (cross-cutting)

### Takeaway
At least two current apps let users anchor reminders to a prayer with an offset, and the reminders move with prayer times every day. This is exactly Thekra's model and a proven listing-level feature.

### Cited Findings
- Muslim Habits Tracker: a habit can use a clock time **or** be linked to Fajr/Dhuhr/Asr/Maghrib/Isha with an offset (v2.0, 6 May). Example: "Remind me 10 minutes before Maghrib"; "prayer-linked reminders move with the prayer times every day" (v2.4). You can act from the notification, and reminders skip habits already done. An evening-before reminder exists for Monday/Thursday fasts, White Days, Arafah and Ashura. Free tier: 2 habits. — [App Store: Muslim Habits Tracker](https://apps.apple.com/app/id6741549316)
- Just Pray: "up to three reminders per prayer — before, during, and after" (listing, via search summary). A reviewer reported the "after 15 minutes" reminder firing for an already-logged prayer. — [App Store: Just Pray](https://apps.apple.com/app/id6747154163)
- Things 3: a date-time `when` adds a reminder, and `evening` is a scheduling bucket of its own. — [Things URL scheme](https://culturedcode.com/things/support/articles/2803573/)

### Inferences
- **Borrow:** in add-a-habit, the "when" step offers prayer anchors first (بعد الفجر، قبل المغرب بـ ١٠ دقائق…) and clock time second. Show the computed time today in small text, so the anchor is understandable.
- **Borrow:** suppress a reminder if the item is already done. Just Pray's bug report shows users notice when this fails.
- **Borrow:** "evening-before" reminders for periodic acts, such as fasting tomorrow, which matches Thekra's «الأعمال الدورية».
- **Note on limits:** Muslim Habits Tracker's free limit of 2 habits is a paywall limit. Thekra's limit of 3 is a deliberate *focus* limit, and the UI should say why, citing «أدومها وإن قل», rather than look like a paywall.

### Gaps
- No public screenshot description of the add-habit "anchor to prayer" picker was found, so its exact UI is unknown.
