# New-habit creation as a stepper: app teardowns, wizard evidence, habit science, and a recommended flow for Thekra

Method and labels. Researched on 2026-12-11. Every claim carries one of three labels:
- **[observed]**: I read it myself, either in Thekra's code (file:line) or in the full text of a fetched page.
- **[described]**: a help page, store listing, review, or search-result summary describes it, and I did not see the screen. Treat these as second-hand.
- **[inferred]**: my own reasoning from the cited material.

Limits. I could not install or run any of the apps, so none of the teardowns comes from hands-on screens. Some sources failed: a Habitify help URL returned 404, Material 2 did not render, and the Fabulous/Firebase case-study PDF could not be extracted. I found no public completion-rate data for any habit app's create-habit flow.

Repo paths below are relative to `/Users/moedad/Documents/work/Personal Projects/Thekra/.claude/worktrees/ui-alternatives-research-c76f61`.

## 1. How leading habit and wellbeing apps run «create a habit» (order and content of steps)

### Takeaway
The leading trackers (Habitify, Streaks, Finch, Muslim Habits Tracker) handle creation as one short form: pick a template or name the habit, set the repeat, then optionally a goal, a time of day and reminders. Most of it is pre-filled, and the extras sit behind "more options". Only the behaviour-change apps (Atoms, Fabulous, Duolingo) turn creation into a guided sequence, and they add one motivational step: an identity line (Atoms), a signed commitment (Fabulous), or a commitment-labelled goal (Duolingo). No app found asks for "why → when → how much → if-blocked → message" as separate screens.

### Cited Findings
**Habitify** [described]
- To add a habit, the user taps + and chooses "Create Good Habit", then either a template or "Create Your Own". — [Habitify: How to add a good habit](https://habitify.me/onboarding-instruction/create-new-habit)
- The page gives the order as: (1) template or own; (2) Repeat, with tabs for Daily (days of the week), Monthly (dates) and Interval (every 2–7 days); (3) Goal and unit, where templates bring suitable units and "Create Your Own" offers "min" and "times", plus a logging method (manual or Apple Health / Google Fit); (4) Time of Day, Reminders and Start Date; (5) Save. The page does not list defaults. — [Habitify: How to add a good habit](https://habitify.me/onboarding-instruction/create-new-habit)
- Habits are grouped by time of day (Morning, Afternoon, Evening). A goal can be "completion only" (1 time per day) or a number. The goal unit type cannot be changed after creation. "Magic Fill" fills in name, goal and repeat from a typed description, and the user can edit them before saving. (Search summary of Habitify's help centre; one article URL returned 404.) — [Habitify help: Create & Track Good Habits](https://intercom.help/habitify-app/en/collections/15660227-create-track-good-habits)
- [inferred] Habitify's "steps" look like sections of one form, not separate wizard pages. The page numbers them as instructions, not as screens.

**Finch (Self-Care Pet)** [described]
- From the home screen the user taps "+ Add Goal" and chooses a frequency (daily, weekly). Time of day and notifications sit under "more options". — [Finch Help: Creating and Completing Goals](https://help.finchcare.com/hc/en-us/articles/37779940291213-Creating-and-Completing-Goals)
- [inferred] Finch asks only the name and how often by default. Everything else is progressive disclosure.

**Streaks** [described]
- The listing advertises 600+ task icons, a setting for how often a task must be completed, negative tasks (breaking a bad habit), and timed tasks. A reviewer wanted a help article because negative tasks were hard to set up. I found no official step-by-step help page. — [Streaks on the App Store](https://apps.apple.com/us/app/streaks/id963034692)

**Atoms (James Clear, «Atomic Habits»)** [described]
- Onboarding is about 10 steps. Creating a habit frames it as an identity statement: "I will [habit], [time/location] so that I can become [type of person]." Users can create and track a habit without an account. The paywall (a 28-day trial modal) appears only after the first habit is set up, and the account request comes later. — [Screens Design: Atoms showcase](https://screensdesign.com/showcase/atoms-from-atomic-habits)
- Fortune describes the flow as drafting a habit from prompts about your interests, values and goals, then tying it to an identity. — [Fortune, 2024-02-14](https://fortune.com/well/2024/02/14/atomic-habits-james-clear-app-goals-atoms/)
- A reviewer criticised the three-habit limit as "a non-starter". Entrepreneur mentions six habits in the trial, so the limit may have changed. — search summary of [Nickey, product review](https://nickey.substack.com/p/product-review-james-clears-atoms) and [Entrepreneur](https://entrepreneur.com/business-news/james-clears-atoms-app-helps-build-atomic-habits/473491)
- [inferred] Atoms puts the behaviour, the time/place (implementation intention) and the identity into one sentence instead of three screens. It also caps active habits, as Thekra does (3).

**Fabulous** [described]
- The first habit is preset ("drink water" in the morning, in the journey "An Unexpected Journey"), and the next task unlocks after 3 days. — search summaries of [Healthline review](https://www.healthline.com/healthy/fabulous-app-review) and [Apple App Store story](https://apps.apple.com/us/story/id1324941860)
- The onboarding shows a contract in the user's name, written in first person, which the user "signs" with a thumbprint gesture. — search summary of [Built for Mars: Fabulous](https://builtformars.com/company/fabulous)
- A critique says the onboarding asks for a lot of information before building trust, and suggests a tedious onboarding may filter out unmotivated users. — [The Behavioral Scientist: Fabulous onboarding critique](https://www.thebehavioralscientist.com/articles/fabulous-app-product-critique-onboarding)
- Per a Firebase case study, users who got a customised onboarding returned twice as often. I could not extract the PDF text, so this rests only on the search snippet. — [Firebase: Fabulous case study (PDF)](https://firebase.google.cn/downloads/Firebase_Fabulous_Case_Study.pdf?hl=it)

**Duolingo (daily-goal setting)**
- [described] Onboarding asks for a daily time goal before the first lesson, and asks for a streak goal later. A screen library lists a daily-goal screen whose button reads "I'M COMMITTED". A designer's thread says they removed the preselected streak-goal option to force a choice, and the button reads "Commit to my goal" instead of "Continue". — search summaries of [Appcues GoodUX: Duolingo](https://goodux.appcues.com/blog/duolingo-user-onboarding) and [Lazyweb: Duolingo streak goals](https://design.lazyweb.com/blog/duolingo-streak-goals-retention)
- [observed] Duolingo's blog (Anton Yu, 2020-11-19) reports that learners with higher daily goals were less likely to keep a streak. The "intense" tier did worst, and almost 40% of those learners had picked it. "Establishing a goal appeared to be a barrier to forming a daily habit." After decoupling (one lesson extends the streak; the goal is tracked separately), the A/B results were: daily learners on a streak +10.5% in 20 days, new learners +19%, D14 retention +3.3%, DAU +1%, all relative. The trade-off: fewer learners reached their daily goal. — [Duolingo Blog: Improving the streak](https://blog.duolingo.com/improving-the-streak)

**Muslim habit apps** [described]
- Muslim Habits Tracker covers prayers, Quran, dhikr and Sunnah. A custom habit takes a name, an icon and the days. Custom habits are paid, and the free tier allows 2 habits. — [Muslim Habits Tracker on the App Store](https://apps.apple.com/app/id6741549316)
- My Deen lets the user add "Amals" (prayer, Quran, kindness). TaskSal lets the user choose icons, colours and categories such as prayer or Quran. Just Pray allows up to 3 reminders per prayer (before, during, after). — search summaries of [My Deen](https://apps.apple.com/us/app/-/id6739484125) and [TaskSal](https://play.google.com/store/apps/details?id=com.app.tasksal)
- I found no listing for an app named "Pillars" with a habit flow, and none that describes anchoring a habit to a specific prayer.

### Inferences
- [inferred] Across these apps the common order is: **what (template first) → how often/which days → how much → when (time of day / reminder) → save**. Templates come first and prefill everything after them.
- [inferred] Motivational framing (identity in Atoms, a contract in Fabulous, "I'm committed" in Duolingo) is a single line or button inside a step. It is never a separate long questionnaire.
- [inferred] Anchoring a habit to a prayer is a gap in the Muslim apps found. Thekra's `SlotsEditor`, which offers prayer anchors first, is a differentiator worth putting front and centre.
- [inferred] Duolingo's data argues for defaulting to a small amount and not letting the chosen amount gate success. Thekra already does this with "far/near → 2 or 5" and «القدر الأدنى».

### Gaps
- Structured, Me+ / Rise, Headspace and Calm: I found no reliable description of their create flows. Structured results were store listings that mention colour/icon, time and duration only. Headspace, Calm and Rise were not reached within the search budget.
- No screen-level teardown of any of these flows (Mobbin is behind a login). Step counts and order come from help pages and reviews, not from screens I saw.
- No public completion or abandonment rates for any app's create-habit flow.

## 2. Evidence on stepper vs single form, step count, progress indicators, back/skip, keeping input, keyboard and RTL

### Takeaway
Wizards suit novice or infrequent tasks with a forced order, and they become annoying when repeated. The number of fields matters more than the number of steps. Each step should ask one thing, the steps should carry their names, completed steps should be marked, a Back control must always be present, and answers must survive going back. Use dots or labels for a few steps and a progress bar for many. No source gives a hard ideal step count; design systems cluster around 3–5.

### Cited Findings
- [observed] NN/g (Raluca Budiu, 2017-06-25): use wizards for novice users or infrequent processes such as setup. For repeated tasks, offer a faster alternative, because repeated use "can quickly become annoying". Enforce order. Label each step with what the user will do, since generic "Next" has weak information scent. Show the list of steps with the current one highlighted and the completed ones marked. Provide explicit next and previous buttons. Let users exit midway, save state, and resume. Reuse prior selections as defaults next time. The article gives no ideal step count and nothing on mobile or review steps. — [NN/g: Wizards: Definition and Design Recommendations](https://www.nngroup.com/articles/wizards/)
- [observed] GOV.UK: "Asking just one question per question page helps users understand what you're asking them to do." Always include a Back link at the top, because "some users do not trust browser back buttons when they're entering data". Back must return users to the previous page "in the state they last saw it". — [GOV.UK Design System: Question pages](https://design-system.service.gov.uk/patterns/question-pages/)
- [described] Baymard (2024): the step count matters less than the total number of form fields. The average checkout is 5.1 steps and 11.3 fields, and most sites need only 8. A 2011 Baymard article found that a one-page checkout does not necessarily beat an optimised multi-step one, and that users "had relatively few problems navigating between multiple steps". — search summaries of [Baymard: checkout flow average form fields](https://baymard.com/blog/checkout-flow-average-form-fields) and [Baymard: one-page checkout](https://baymard.com/blog/one-page-checkout)
- [observed] Material Design (v1, no longer maintained) mobile steppers: "Use dots when the number of steps isn't large"; "Use a progress bar when there are many steps" or when steps are added mid-way. Text steppers show the step at the top. Editable steps let users return and change a completed step. Optional steps in a linear flow are marked "optional". — [Material Design 1: Steppers](https://m1.material.io/components/steppers.html)
- [described] Design systems (Visa, Semrush, Actian and others) recommend a stepper for 3+ ordered steps, cite 3–5 steps as the typical range, and advise a plain form when fields are few or can be filled in any order. — search summary of [Visa Design System: Wizard usage](https://design.visa.com/patterns/wizard/usage/)
- [described] Telerik guidance: defer the committing action to the last step, and keep a Previous button because users spot mistakes late. — search summary of [Telerik: stepper wizard UX](https://www.telerik.com/blogs/master-ux-processes-blazor-stepper-wizard-components)

### Inferences
- [inferred] The way to make a habit flow more likely to be finished is fewer decisions per screen and pre-filled defaults, not fewer screens. Baymard's finding that fields matter more than steps, combined with GOV.UK's one-question-per-page rule, supports splitting an overloaded screen even if that adds a step.
- [inferred] Thekra users add habits repeatedly (up to 3 active, then swaps), so NN/g's warning applies. Offer a fast path, «احفظ بالمقترح», once the habit is chosen, because every later field has a sensible default.
- [inferred] Progress indicator for 4–5 steps on a phone: short one-word labels per step, or "الخطوة ٢ من ٥" plus the current step's name. With 5 labels in a ~343pt row (375 minus the 16pt gutters), each label gets about 68pt. A two-word label such as «القدر والوقت» is at risk of being cut off by `numberOfLines={1}`.
- [inferred] RTL: the step row runs right to left (React Native flex rows mirror under RTL), the "next" arrow points left, and step numbers should follow the app's numeral setting. GOV.UK's top Back link maps to the header back chevron, which also mirrors.
- [inferred] Keyboard: the free-text steps (the if-blocked plan, the message to self) should carry one text field each, with the footer button kept above the keyboard. Example chips the user can tap to fill the field cut typing.

### Gaps
- I did not verify whether Material 3 still documents a stepper. It does not appear among M3's components to my knowledge, but this is unverified.
- I did not fetch Apple's HIG guidance on multi-step flows within the budget.
- I found no controlled study that compares a stepper with a single form for habit or goal creation specifically.

## 3. Habit-formation techniques that fit inside one step, and how to ask them without friction

### Takeaway
Three techniques have the strongest support and map cleanly onto single steps. An **implementation intention** or **anchor** («بعد صلاة الفجر») fits the "when" step. **Start tiny** fits the "how much" step. An **if-then obstacle plan** («إذا منعني شيء… فإني…») fits an optional step. Identity framing is used by Atoms but has weaker direct evidence. Each should be asked as a tap on a pre-filled choice, not as free text.

### Cited Findings
- [described] Gollwitzer & Sheeran (2006) meta-analysis, *Advances in Experimental Social Psychology* 38, 69–119: across 94 independent tests (more than 8,000 participants), implementation intentions ("if situation X, then I will do Y") had a medium-to-large effect on goal attainment, d = .65, beyond goal intentions alone. — [NCI: Implementation Intentions](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions); [Uni Konstanz record](https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f)
- [described] BJ Fogg's Tiny Habits recipe is "After I [anchor], I will [tiny behaviour]", then celebrate at once. The anchor must be a precise existing action, and the tiny behaviour should take under 30 seconds. Example: "After I brush, I will floss one tooth." — [Stanford: Tiny Habits introduction (PDF)](https://med.stanford.edu/content/dam/sm/ascend/documents/Introduction_%20Tiny%20Habits%20for%20Self%20Compassion,%20Getting%20Started.pdf); [Xavier University: Tiny Habits guide (PDF)](https://www.xavier.edu/wellbeing/documents/tinyhabitsguide.pdf)
- [described] Atoms uses the identity frame "so that I can become [type of person]". — [Screens Design: Atoms](https://screensdesign.com/showcase/atoms-from-atomic-habits)
- [observed] Duolingo: an ambitious goal chosen at setup was linked to fewer streaks. — [Duolingo Blog](https://blog.duolingo.com/improving-the-streak)
- [observed, Thekra] Thekra already carries both techniques as hints: «اجعل العادة بعد صلاة بعينها، فالصلاة تذكّرك بها.» (anchor-prayer) and «ابدأ بقدر يسير جدًا لا تحتاج معه إلى همّة.» (start-tiny). These are in `mobile/src/lib/i18n/ar.json` under `practice.strategies.items.*.idea`, shown by `StrategyLine` at `mobile/app/practice/add.tsx:583-592`. The same keys also hold ready question forms («بعد أي صلاة تعمل {{habit}}؟», «ما أصغر قدر من {{habit}} تبدأ به؟») and suggestion forms («بعد صلاة {{prayer}} مباشرة، في مكان صلاتي.»).

### Inferences
- [inferred] Thekra already asks the anchor twice in step 2: once as the prayer-anchor reminder slots (`SlotsEditor`) and again as the free-text «بعد ماذا ستفعلها؟». Asking it once, as a tap on a prayer, and pre-filling the loop's `cue` from that choice removes typing and duplication. Thekra's own `anchor-prayer.ask` string («بعد أي صلاة تعمل {{habit}}؟») is the ready question.
- [inferred] The if-then plan («إذا منعك شيء، فماذا تفعل؟») is the part of an implementation intention with meta-analytic support (Gollwitzer). Keep it, but offer 2–3 tappable fallbacks («أقرأ صفحة واحدة قبل النوم», «أؤديها بالقدر الأدنى») over an empty field. It pairs naturally with «القدر الأدنى» and «رسالة إلى نفسك»: all three are plans for a hard day.
- [inferred] Fogg's "celebrate" corresponds to the save toast and the first-day screen. Fabulous's contract and Duolingo's "I'm committed" suggest the final button can carry the commitment: «أعزم على هذه العادة» or «احفظ العادة». The commitment-button finding is described only, and its effect on retention is unproven.
- [inferred] Identity framing («لأكون من الذاكرين…») has no direct evidence in the sources found, and on a Muslim app it could read as self-praise. Niyyah (intention) is the culturally native equivalent, and Thekra already offers «نية اليوم» as a switch. Any "why" line should stay optional and should not be added as a new required step without the owner's decision.

### Gaps
- No source measures the effect of asking an if-then plan inside an app's create flow, as opposed to in lab or field studies.
- I did not fetch the primary Gollwitzer & Sheeran full text. The figures come from the NCI and Konstanz secondary records.

## 4. Thekra's current add-habit flow (read-only audit)

### Takeaway
Thekra **already** has a 4-step stepper: «العادة» → «القدر والوقت» → «رسالتك» → «المراجعة». It has labelled numbered circles, a Back guard that keeps input, «تخطَّ» on optional steps, a review screen, and pre-filled defaults. The problem is not "form vs stepper". Step 2 asks about 7 separate things on one scrolling page, including two free-text fields and a settings question that saves the moment it is tapped. That overloaded step is what should be split or slimmed.

### Cited Findings (all [observed] in code)
**Frame and rules**
- Steps are `'what' | 'amount' | 'message' | 'review'` (`mobile/app/practice/add.tsx:84-85`). The doc comment describing the flow is at `:1-14`.
- A periodic act drops the message step, leaving 3 steps (`:162-163`). `?habit=` (from «اجعلها عادتي» or a periodic act) preselects the habit and opens on step 2 (`:124-125`).
- The limit gate: with 3 habits, «أضف» opens `HabitAddChoiceSheet` (archive or delete one); a periodic act past its limit opens `LimitSheet` (`:146`, `:180-191`). A habit with a people circle redirects to `/practice/kinship` (`:147-150`).
- The system Back moves one step back, not out, so no input is lost (`usePreventRemove`, `:172-178`). Input is held in screen state (`:124-137`); there is no draft persistence if the app is killed.
- Loading shows a skeleton with the indicator (`:192`, `:631-649`). An error shows `ErrorState` with a retry (`:193-199`).
- `StepIndicator` draws numbered circles with one-line labels; the current and completed circles are filled. It has a progressbar role and the label «الخطوة n من total» (`:457-479`). Strings: «العادة / القدر والوقت / رسالتك / المراجعة».
- The footer `ButtonPair` has the primary button «التالي» with an arrow (the last step's button has no arrow) and the secondary «تخطَّ» on optional steps only (`:446-451`).

**Step 1 «العادة»** (`:257-282`, `ChooseStep` `:494-548`)
- Eyebrow «أعِنّي على طاعة», title «ماذا؟», lead «اختر عادة واحدة تبدأ بها.», example «مثال: أذكار الصباح والمساء.».
- For the first habit only, a story line appears (`StoryLine moment="lateStart"`, `:512`). It is followed by a privacy note «عاداتك محفوظة في حسابك، وتعمل بلا اتصال أيضًا.» (`:513`).
- A radio list of catalog habits shows each habit's hint (its `timeHint`, or its evidence basis) (`:514-527`). Habits already added appear under «في عاداتك», linked to their pages (`:529-545`).
- «التالي» is disabled until a habit is chosen (`:509`). «تخطَّ» here does not skip: it picks a default habit (`defaultHabitKey`) and goes to step 2 (`:273-279`, `:510`).

**Step 2 «القدر والوقت»**, title «كم ومتى؟», lead «ابدأ صغيرًا جدًا، وداوم عليه، ولا تزد إلا بعد ثبات.» (`:288-347`). In order:
1. The start-tiny hint `StrategyLine` (`:307`).
2. Distance radio: «بعيد عنها / لم أعتدها بعد» or «قريب منها / أفعلها أحيانًا»; default `far` (`:127`, `:308-312`).
3. The computed start «نبدأ بقدر صغير جدًا: {amount}» with «لا زيادة قبل شهر من الثبات…» (`:313`). The amount comes from the catalog's `start.far/near`, else `startSuggestion`, which gives far = 2 and near = 5 (`mobile/src/lib/practice/plan-view.ts:135-138`; `packages/practice-core/src/plan.ts:325-327`).
4. Optional «القدر الأدنى (اختياري)»: chips from `LADDER` below the start amount (`add.tsx:314-328`; `plan.ts:248`).
5. The anchor-prayer hint `StrategyLine` (`:330`).
6. Reminder times (`SlotsEditor`: prayer anchors that suit the deed first, then «وقت أختاره») and the weekdays (`WeekdayPicker`) (`:331`, `:558-581`; `mobile/src/components/practice/editors.tsx:92-96`). Defaults come from the habit's `defaultSlots` / window / today's prayer times (`add.tsx:87-89`) and its `defaultRule` (`:154-160`).
7. «سؤالان اختياريان»: «بعد ماذا ستفعلها؟» and «إذا منعك شيء، فماذا تفعل؟», free text with a 140-character limit (`mobile/src/components/practice/PlanEditSheet.tsx:181-202`). They are saved as the plan's first `HabitLoop` (`cue`, `ifThen`) (`mobile/src/lib/practice/habits-view.ts:179-186`).
8. `LoadCheck`: if free time is unknown, it asks «كم دقيقة حرة لديك في اليوم؟» with chips from 15 to 180. Tapping one **writes settings immediately**, before the habit is saved (`add.tsx:596-619`, `:600-603`). Otherwise it shows the load against free time, with the «الفرض قبل النفل، فخفّف…» warning (`:621-628`).
- «التالي» is disabled with no reminder time or an empty day set (`:305`).

**Step 3 «رسالة إلى نفسك»** (optional, `:349-375`)
- One multiline field, «سطر تقرؤه حين يثقل عليك الطريق. اختياري.», capped at `SELF_MESSAGE_MAX_LENGTH`. A notice shows when 10 messages already exist (`:372`). «تخطَّ» clears the field.

**Step 4 «المراجعة»** (`:377-411`)
- Summary rows: the habit, «تبدأ بـ», the minimum, the days, the two loop answers, and the message (`:378-386`). The lead is «تعدّل كل شيء لاحقًا من صفحة العادة.».
- For the first non-periodic habit, two switches: «نية اليوم» and «المحاسبة المسائية» (`:399-404`).
- The button «احفظ العادة».

**Save** (`create()`, `:206-249`)
- Validation sends the user back to step 2 on a missing time or day (`:210-220`).
- The loop is built from the answers, and the minimum is applied when it is valid (`:224-232`).
- On a heavy day the habit starts in ebb (`:238`).
- The habit and its tied message are saved; the first-habit prefs are applied (`:241-245`).
- A toast confirms («أُضيفت «…» إلى عاداتك»). The notification permission is asked only after the first habit (`:239`, `:247`, `:251-255`).
- The screen returns to «اليوم», or to «الأعمال الدورية» for a periodic act (`:248`).

### Inferences — what must be kept in any rebuild
- [inferred] **Keep:**
  - the catalog-first choice and the «في عاداتك» section;
  - the `?habit=` entry on the second step;
  - the 3-habit and periodic limit gates before the flow;
  - the people-circle redirect;
  - a step-aware Back that keeps input;
  - the defaults that make every later step valid on arrival;
  - far/near leading to a tiny start, plus the «لا زيادة قبل شهر» rule;
  - the optional floor, the prayer-anchored reminder slots and weekdays, the if-then answer saved as `HabitLoop`, and the optional message tied to the plan (max 10);
  - the load check and its «الفرض قبل النفل» message;
  - the review with "editable later", and the first-habit switches;
  - the periodic variant without a message;
  - ebb on heavy days, the permission ask after the first save, and the toast and return destination;
  - the progressbar accessibility label.
- [inferred] **Problems to fix:**
  - (a) Step 2 asks 6–7 decisions on one page, against GOV.UK's one-thing-per-page rule.
  - (b) The anchor is asked twice: as the prayer slot and again as «بعد ماذا ستفعلها؟».
  - (c) The free-minutes chips save a setting mid-flow, a side effect before the commit.
  - (d) «تخطَّ» on step 1 means "choose for me", which is a different meaning from «تخطَّ» on optional steps.
  - (e) The step label «القدر والوقت» is two words in a 4–5 column row.
  - (f) No draft survives leaving the app.

### Gaps
- I did not run the app. The audit is from code, and the owner's rule ([[test-by-using-the-app]]) requires a hands-on run before judging the flow's feel.
- No analytics exist in the repo to show where users drop out of this flow.

## 5. Recommended stepper for Thekra

### Takeaway
Keep a short linear stepper, but redistribute it: **العادة → الوقت → القدر → عند التعثّر (optional) → المراجعة**. That is 5 steps from scratch and 4 when the habit is preselected. Each step asks one question, every step is pre-filled, a «احفظ بالمقترح» shortcut jumps to the review from step 2 onward, and the anchor and if-then plan are taps, not typing.

### Cited Findings
- One question per page, a top Back link, and the previous state restored on Back. — [GOV.UK Question pages](https://design-system.service.gov.uk/patterns/question-pages/)
- Name the steps, mark completed ones, offer a faster path for repeated use, and reuse prior choices as defaults. — [NN/g Wizards](https://www.nngroup.com/articles/wizards/)
- The number of fields matters more than the number of steps. — [Baymard](https://baymard.com/blog/checkout-flow-average-form-fields)
- Dots or labels for few steps, a progress bar for many; mark optional steps. — [Material 1 Steppers](https://m1.material.io/components/steppers.html)
- Anchor plus tiny behaviour (Fogg) and if-then plans (d = .65). — [Stanford Tiny Habits PDF](https://med.stanford.edu/content/dam/sm/ascend/documents/Introduction_%20Tiny%20Habits%20for%20Self%20Compassion,%20Getting%20Started.pdf); [NCI](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions)
- Ambitious goals at setup work against streaks. — [Duolingo Blog](https://blog.duolingo.com/improving-the-streak)

### Inferences (the proposed flow; all [inferred], to be confirmed with the owner)
1. **«العادة»** (required). This step stays as it is. Rename the step-1 «تخطَّ» to «اختر لي» so it no longer looks like the optional-step skip. Keep the first-habit story line and the privacy note. Selecting a habit can auto-advance, or keep «التالي». Default: none (a forced choice, as in Duolingo).
2. **«الوقت»** (required, pre-filled).
   - Question: «بعد أي صلاة تعمل {{habit}}؟» (this string already exists).
   - Prayer-anchor chips first, then «وقت أختاره», then the weekdays.
   - Default: the habit's `defaultSlots` and `defaultRule`.
   - The chosen anchor also fills the loop's «بعد ماذا» (`cue`), so the free-text duplicate goes away.
   - Keep the hint «يُفضَّل وقتان…».
   - Footer: «التالي» and «احفظ بالمقترح», which goes to the review.
3. **«القدر»** (required, pre-filled).
   - Question: «ما مدى قربك من هذه العادة الآن؟» with far/near (default far), followed by «نبدأ بقدر صغير جدًا: X».
   - «القدر الأدنى» stays below it as optional chips, or is folded into step 4.
   - Lead: «ابدأ صغيرًا جدًا…».
4. **«يوم صعب»** (optional, marked «اختياري», «تخطَّ» shown).
   - «إذا منعك شيء، فماذا تفعل؟» with 2–3 tappable fallbacks, one of them «أؤديها بالقدر الأدنى».
   - Then «رسالة إلى نفسك» as one field with example chips.
   - Hidden for periodic acts.
   - Grouping all hard-day plans here leaves one optional screen instead of two optional blocks spread over two steps.
5. **«المراجعة»**.
   - The summary rows. Each row can be tapped to jump to its step (an editable stepper, per Material).
   - The load check shown as a verdict. If free time is unknown, ask it here and save it only with the habit, which removes the mid-flow side effect.
   - The first-habit switches.
   - The button «احفظ العادة». A commitment wording such as «أعزم عليها» is an option for the owner.
- **Progress indicator.** Keep the numbered, labelled circles with one-word labels (العادة · الوقت · القدر · يوم صعب · المراجعة), or switch to «الخطوة ٢ من ٥» plus the step title if labels truncate at 375pt. Show «اختياري» under step 4. Mark completed steps with a check. Keep the RTL order and a left-pointing next arrow.
- **Back and skip.** Keep `usePreventRemove`. Back always keeps input, and the header back chevron is always visible. «تخطَّ» appears only on optional steps. Consider persisting the draft to the store so a killed app resumes (NN/g "save state"). That needs an owner decision, because it adds state.
- **Keyboard.** Only step 4 has text fields. Keep `Screen keyboard`, and keep the footer visible above the keyboard.
- **Expected effect.** No source gives a completion rate for this exact pattern. The case rests on fewer decisions per screen, defaults that make every step one tap, and a fast path for repeat adds. Measure it: add step-view and step-complete events, if the owner wants analytics, and compare drop-off per step before and after.

### Gaps
- No completion-rate data for habit-creation steppers, from any app or study. The recommendation rests on general form and wizard guidance plus behavioural science.
- Whether «بعد ماذا ستفعلها؟» may be dropped as free text, with `cue` filled from the anchor, is a data and content decision for the owner. The current `HabitLoop.cue` is free text (`packages/practice-core/src/plan.ts:126-142`).
- I did not cover the teardowns for Me+ / Rise, Structured, Headspace or Calm. A follow-up with hands-on screens would close this.
