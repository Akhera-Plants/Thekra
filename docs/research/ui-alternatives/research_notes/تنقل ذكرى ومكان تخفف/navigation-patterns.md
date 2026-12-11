# App-level navigation patterns for Thekra (app tabs, web top bar, where «تخفَّف» lives)

Scope note: sources opened on 2026-12-10. The Apple HIG pages were read from Apple's own JSON feed of the live page (tab bars page change log: last updated June 8, 2026). The Material 3 site (m3.material.io) renders with JavaScript and could not be read; Material 3 statements below come from Android's official developer docs, which quote and link M3, and older Material statements come from m1.material.io (marked as such). NN/g numbers are quoted from the articles. "Inferences" are mine, applied to the current Thekra map (ia-map.md: app tabs الرئيسية · عاداتي · المزيد; web top bar with 5 items + «المزيد ▾»; تخفَّف reached from عاداتي, a sin page, onboarding and the header «لحظة مجاهدة» button).

## 1. What Apple HIG, Material and NN/g say about tab count, labels, hidden vs visible navigation and «More»

### Takeaway
All three agree: 3–5 labelled, always-visible destinations of similar importance; tabs are for places, not actions; hidden navigation (hamburger, More, overflow) is used markedly less (NN/g: 27% vs 48% on desktop, 57% vs 86% on mobile) and makes tasks slower. Apple now explicitly says "Avoid overflow tabs" because the More tab "makes it harder for people to reach and notice content".

### Cited Findings
**Apple HIG, Tab bars (updated June 8, 2026)**
- "Use a tab bar to support navigation, not to provide actions." Controls that act on the current view belong in a toolbar. — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- "Make sure the tab bar is visible when people navigate to different sections of your app. If you hide the tab bar, people can forget which area of the app they're in." Exception: a modal view. — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- On count: "weigh the complexity of additional tabs against the need for people to frequently access each section; keep in mind that it's generally easier to navigate among fewer tabs." For complex structures, "consider a sidebar or a tab bar that adapts to a sidebar". — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- "Avoid overflow tabs ... the trailing tab becomes a More tab in iOS and iPadOS ... The More tab makes it harder for people to reach and notice content on tabs that are hidden, so limit scenarios in your app where this can happen." (Note: Apple's warning is about the system overflow tab; a hand-made «المزيد» tab has the same effect by the same logic — inference.) — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- "Don't disable or hide tab bar buttons, even when their content is unavailable ... makes your app's interface appear unstable and unpredictable. If a section is empty, explain why its content is unavailable." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- "Include tab labels ... Use single words whenever possible." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Badges: "Reserve badges for critical information so you don't dilute their impact and meaning." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- iPadOS: if users can customise tabs, "aim for a default list of five or fewer to preserve continuity between compact and regular view sizes." A tab bar "can include a dedicated search tab at the trailing end." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)

**Material (Android docs quoting M3; and Material 1)**
- M3: use navigation bars for "Three to five destinations of equal importance", "Compact window sizes", "Consistent destinations across app screens". — [Android Developers: Navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar)
- Material 1 (older, still the clearest statement): bottom navigation should not be used for "Views focused on a single task, such as an email 'Compose' screen" or "Views containing user preferences or settings". "If there are fewer than three destinations, consider using tabs instead." With 3 items show icon + label at all times. — [Material 1: Bottom navigation](https://m1.material.io/components/bottom-navigation.html)
- I could not confirm that the current M3 page repeats the "not for settings" rule; a search found it only in older Material pages. — [search summary of material.io bottom navigation](https://material.io/components/bottom-navigation)

**NN/g, hidden vs visible navigation**
- Navigation usage — desktop: hidden 27%, visible 48%, combo 50%; mobile: hidden 57%, combo 86%. Content discoverability dropped by more than 20% with hidden navigation on both devices. Task difficulty (1–7): hidden 2.6, combo 2.3, visible 2.1. Desktop tasks with hidden nav were at least 39% slower; on mobile 15% slower than combo. — [NN/g: Hamburger Menus and Hidden Navigation Hurt UX Metrics](https://www.nngroup.com/articles/hamburger-menus/)
- Recommendations: desktop — avoid hidden navigation, show top-level options across the top or down the left; mobile with 4 or fewer top-level links — show them visibly; more than 4 — hide some, but support with in-page links. — [NN/g: Hamburger Menus](https://www.nngroup.com/articles/hamburger-menus/)
- Mobile site comparison: combo nav used by 89% (SupermarketHQ) vs hidden 44% (Bloomberg), time to first nav use 24s vs 33s. Recommends visible nav "when there are only about 4–5 top-level options". — [NN/g: Find Navigation on Mobile, Even with a Hamburger](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/)
- "If your site has more than 5 options, it's hard to fit them in a tab or navigation bar"; labelled icons are "a recommended best practice"; the hamburger is "less discoverable ... 'out of sight is out of mind'" and "best suited for content-heavy, browse-mostly sites and apps". — [NN/g: Basic Patterns for Mobile Navigation](https://www.nngroup.com/articles/mobile-navigation-patterns/)

### Inferences
- Thekra's app has 3 tabs, one of which (المزيد) is a hidden-navigation bucket. Per NN/g's numbers, anything placed only in المزيد (strategies, saved items, صحبة, بستان, all settings) should be expected to be found by roughly half to two-thirds as many people as a visible item. This matches the ia-map finding that the topic lists are reachable only from home doors.
- Rule (a): target 4 tabs, at most 5; every tab a place, single-word label, always shown with its label.
- Rule (d): «المزيد» is acceptable only for low-frequency items (settings, about, account, export). Anything in the daily loop must not live there. A clearer name than «المزيد» is a "profile/you" tab (e.g. «أنا» / «حسابي») that holds settings plus personal archives, the model Headspace uses (Profile tab with Settings at top — see section 2).
- Settings as a tab: Material 1 says bottom navigation is not for settings views; folding settings into a profile/you tab is the common compromise (inference; not a documented rule).

### Gaps
- Could not read the current M3 navigation bar page text directly; whether M3 (2025–26 Expressive) still says "not for settings" is unconfirmed.
- No NN/g study measuring a mobile "More" tab specifically (as opposed to a hamburger) was found; the transfer of the hamburger numbers to a More tab is an inference, backed by Apple's qualitative statement.

## 2. When does a feature deserve a top-level tab? (frequency, task type, daily loop, case studies)

### Takeaway
Sources consistently frame tabs as the sections "people use most" and weigh "the need for people to frequently access each section". Product changes at Instagram (Reels and DMs moved to the first tabs because they drive use) and Headspace (category tabs removed in favour of a single «Today» tab plus «Explore») show tabs following the daily loop, not the feature list. No source I found publishes before/after metrics for a tab change.

### Cited Findings
- Apple: a tab bar "provides access to the sections of your app that people use most"; weigh tab complexity "against the need for people to frequently access each section". — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- M3: destinations "of equal importance". — [Android Developers: Navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar)
- Headspace: "In previous versions of Headspace, the core navigation included tabs for meditation, focus, movement, and sleep." User research "convinced the team to strip away that complexity and focus instead on the app's Today tab", which gives "one-tap access to activities ... for morning, afternoon, and night". The Explore tab became "the gateway to that vast bank of content — including those former category-based parts of the core navigation." No metrics reported. — [Apple Developer: Behind the Design: Headspace](https://developer.apple.com/news/?id=fkfnhq8u)
- Headspace's Profile tab "is now all in 1 section, with the Settings button on the top left corner at all times." — [Headspace Help: Updated Profile](https://help.headspace.com/hc/en-us/articles/6096184071323-Updated-Profile)
- Headspace refreshed the Today tab again in June 2026 based on member feedback, adding "Your Essentials". — [Headspace Help: Refreshed Today Tab Experience June 2026](https://help.headspace.com/hc/en-us/articles/51443842967195-Refreshed-Today-Tab-Experience-June-2026)
- Instagram (Oct 2025 test): Mosseri said the app was being reorganised around what people use it for most — Reels and DMs, which "have driven most of Instagram's growth" — so the test made them the first tabs (Home, Reels, DMs, Search, Profile) and moved Create to the top-left. — [Engadget](https://www.engadget.com/social-media/instagram-tests-new-layout-that-puts-the-spotlight-on-reels-and-dms-215407062.html); [Social Media Today](https://socialmediatoday.com/news/instagram-prompting-more-users-test-new-ui-reels-dms/803178)
- A third-party blog says the new order became permanent in March 2026; no Meta primary source found, treat with caution. — [Storrito](https://storrito.com/resources/what-instagrams-navigation-redesign-actually-changed/)
- Instagram earlier added Reels and Shop tabs to the tab bar (2020) and later removed the Shop tab (2023) — i.e. a tab given to a business priority that users did not use was withdrawn. — [TechCrunch 2020](https://techcrunch.com/2020/11/12/instagram-redesign-puts-reels-and-shop-tabs-on-the-home-screen/); [NBC News 2023](https://www.nbcnews.com/tech/instagram-will-remove-shop-tab-rcna64998)
- Spotify kept three tabs (Home, Search, Your Library) and redesigned Your Library to reach saved content "faster" on one screen with one search bar; 2023 desktop redesign moved Your Library into the sidebar "to align the desktop experience with the mobile app". — [Spotify Newsroom 2021](https://newsroom.spotify.com/2021-04-29/listeners-can-explore-their-spotify-collections-faster-and-easier-with-a-new-your-library-2/); [MacRumors 2023](https://www.macrumors.com/2023/06/21/spotify-desktop-app-redesigned)

### Inferences
- Test for a tab (proposed rule, synthesised from the above): a destination earns a tab if (1) a typical member opens it on most days, (2) it is a place with its own state to return to (not a one-shot action), and (3) it is used by most members, not a minority. Two of three is a candidate; one of three goes inside another tab.
- For Thekra: الرئيسية (reading/reminders) and عاداتي (daily practice) pass. The reading library (الطاعات / تخفَّف من ذنب / شعب الإيمان) is the Headspace "Explore" equivalent and today has no tab on the app at all — a strong candidate for its own tab (e.g. «اقرأ» / «المكتبة»), mirroring the three items already in the web top bar.
- «تخفَّف» (the private program): daily for those enrolled, but only a minority of members enrol → fails criterion 3. Headspace and Instagram moved category or minority destinations into a broader tab; by the same logic تخفَّف fits inside عاداتي (as a program row, which exists already) rather than a tab of its own. See section 6 for why a conditional tab is risky.
- «لحظة مجاهدة» is an action, not a place → not a tab (see section 3).

### Gaps
- No published engagement/retention numbers for any of these tab changes were found (Instagram, Headspace, Spotify all describe intent, not measured effect).
- Duolingo, Calm and faith apps (Muslim Pro, Quran apps) tab histories were not verified in this pass.

## 3. Center / primary action tab patterns (raised button, panic/SOS)

### Takeaway
Platform guidance argues against putting an action in the tab bar ("support navigation, not ... actions"); practice is mixed — Instagram itself moved Create out of the center into the top corner in its 2025 test. Quit-habit apps make a "panic button" a headline feature, but the store listings I found do not say where it sits.

### Cited Findings
- Apple: "Use a tab bar to support navigation, not to provide actions ... use a toolbar instead." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Material 1: bottom navigation is not for "Views focused on a single task, such as an email 'Compose' screen" (Material's answer for a primary action is the floating action button). — [Material 1: Bottom navigation](https://m1.material.io/components/bottom-navigation.html)
- Instagram's 2025 test removed Create from the center tab and placed it top-left, giving the center slot to DMs. — [Engadget](https://www.engadget.com/social-media/instagram-tests-new-layout-that-puts-the-spotlight-on-reels-and-dms-215407062.html)
- Pattern libraries note a center key-action button (optionally protruding) is common in odd-count tab bars. — [Mobbin glossary: Tab bar](https://mobbin.com/glossary/tab-bar)
- In an Apple developer forum thread on combining the new (Liquid Glass) tab bar with a floating action button, the suggestion was to place the prominent button to the side rather than the center. — [Apple Developer Forums](https://developer.apple.com/forums/thread/787920)
- Critique of Material's FAB: argued to harm UX for Android users (opinion piece). — [freeCodeCamp: Material Design and the mystery meat navigation problem](https://www.freecodecamp.org/news/material-design-and-the-mystery-meat-navigation-problem-65425fb5b52e/)
- Quit-habit apps: QUITTR's "Panic Button" is described as its standout feature alongside streaks, pledges, lessons, community. — [ScreensDesign: QUITTR](https://screensdesign.com/showcase/quittr-quit-porn-now). StopMe centres on "a single prominent button" for cravings plus a home-screen widget. — [App Store: StopMe](https://apps.apple.com/app/id6761662063)
- Apple's iOS tab bar can carry an "attached accessory" (e.g. Music's MiniPlayer) that sits with the tab bar and minimises on scroll. — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)

### Inferences
- A center «لحظة مجاهدة» tab would put a private, sensitive action in the most visible slot for every member, including those not in the program, and on a shared screen. This conflicts with both the "navigation not actions" rule and the privacy goal.
- Better fits, ranked: (1) keep it as an action where the struggling user already is — the تخفَّف program row in اليوم, the program screen, the home widget, a lock-screen/home-screen quick action; (2) a header icon button only for members who enrolled (today it shows for all members, which is worth revisiting); (3) never a raised center tab.
- If a header button stays, it needs a text label or an accessible name; an unlabeled lifebuoy icon is "mystery meat" (inference from NN/g's labelling advice in section 1).

### Gaps
- No usability study found measuring raised center buttons vs plain tabs.
- Placement of the panic button inside QUITTR/Fortify/Brainbuddy not verified (store text does not describe it; screenshots not read).

## 4. Tab order and mirroring in RTL (Arabic)

### Takeaway
In RTL the whole tab bar mirrors: the first tab (Home) sits at the far right, and the "trailing" end (where Apple puts Search/More) is the far left. Icons that show direction or text flip; icons of real-world objects, logos and universal marks do not.

### Cited Findings
- Apple: system UI frameworks "support right-to-left (RTL) by default, allowing system-provided UI components to flip automatically". — [Apple HIG: Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)
- Apple WWDC22 localisation talk states the tab bar runs from right to left in Arabic layouts. — [WWDC22 session 10107](https://developer.apple.com/videos/play/wwdc2022/10107/)
- Flip "controls that help people navigate or access items in a fixed order" (back button points right in RTL). — [Apple HIG: Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)
- Icons: flip those that "represent text or reading direction" and those that show "forward or backward motion"; "Don't flip logos or universal signs and marks" (e.g. checkmark); "avoid flipping interface icons that depict real-world objects" (e.g. clock). — [Apple HIG: Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)
- "Reverse the positions of images when their order is meaningful." — [Apple HIG: Right to left](https://developer.apple.com/design/human-interface-guidelines/right-to-left)
- A vendor RTL table: bottom tab bar "Loads from right-most tab" in RTL. — [Applicaster docs: Right to Left Support](https://docs.applicaster.com/using-zapp/right-to-left-support)
- Implementation pitfalls: RTL flips tab order but sometimes not transitions/swipe direction (Firefox OS bug); react-native-bottom-tabs needed a layout-direction prop so iOS tab order follows Arabic. — [Mozilla Bugzilla 834195](https://bugzilla.mozilla.org/show_bug.cgi?id=834195); [react-native-bottom-tabs PR 494](https://tgfed.nhyvvfeijnh.workers.dev/callstack/react-native-bottom-tabs/pull/494)

### Inferences
- Thekra order (right → left): الرئيسية first on the right, the "you/settings" tab last on the left. This matches the web top bar, where the logo/home sits at the right and account items at the left.
- Icons to keep unflipped: home, book, person, gear, lifebuoy, crescent. Flip only arrows/chevrons and any "list with lines" icon.
- Swipe between tabs (if any) must also be mirrored; check on device after any RN navigation library upgrade.

### Gaps
- I could not verify the actual tab order or labels of Thmanyah, Al Jazeera, Careem, Noon, Absher or Tawakkalna: their store pages and design posts do not describe tabs, and I did not read screenshots. The Careem engineering design case study says nothing about the tab bar ([Careem Engineering](https://engineering.careem.com/posts/designing-a-super-app-experience-for-50-million-users-a-case-study-by-koos)). A hands-on check on a phone is needed.

## 5. Parity between mobile tabs and the web top nav / sidebar

### Takeaway
Both platforms' official docs treat the same destination list as one source rendered differently by window size: bar on compact, rail or sidebar on larger. Spotify explicitly redesigned desktop to "align" with mobile. Web should show its top-level options visibly (NN/g: avoid hidden nav on desktop).

### Cited Findings
- Android: in compact windows destinations are "displayed in a navigation bar at the bottom", in expanded windows "a navigation rail ... is usually a better choice"; `NavigationSuiteScaffold` switches automatically and "The destination UI is used across navigation bars, rails, and drawers" (one destination list). — [Android Developers: Build adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation)
- M3: navigation bars are for "Consistent destinations across app screens". — [Android Developers: Navigation bar](https://developer.android.com/develop/ui/compose/components/navigation-bar)
- Apple: tab bar can "adapt to a sidebar"; keep the customised default list at "five or fewer to preserve continuity between compact and regular view sizes". — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Spotify 2023 desktop redesign aimed "to align the desktop experience with the mobile app", moving Your Library into the sidebar. — [MacRumors](https://www.macrumors.com/2023/06/21/spotify-desktop-app-redesigned); [Spotify Newsroom](https://newsroom.spotify.com/?p=23515)
- NN/g (desktop): "Avoid hidden navigation ... Display top-level options across the top of the page or down the left side." — [NN/g: Hamburger Menus](https://www.nngroup.com/articles/hamburger-menus/)

### Inferences
- Rule (c): one ordered list of top-level destinations (Thekra already has `packages/practice-core/src/nav-map.ts`) drives both the app tab bar and the web top bar. Web may add secondary items (language, theme, avatar) but should not have top-level places the app lacks, or vice versa.
- Today the web top bar has 5 places + «المزيد ▾» and the app has 3 tabs; the three reading lists are top-level on web and absent on the app. Parity means either a reading tab on the app or folding the three web items into one «اقرأ ▾» entry on web — the same grouping on both.
- «تخفَّف من ذنب» (public topic list, /sins) and «تخفَّف» (private program) share one name across both navs; parity makes that collision more visible, so renaming one is a prerequisite (inference from ia-map).
- Phone web drawer «القائمة» is hidden navigation; with ≤4–5 top-level items NN/g would favour a visible bottom bar or visible top links on phone web too.

### Gaps
- No published study measuring user confusion from web/app nav mismatch was found; the parity rule rests on platform guidance and product examples.

## 6. Adaptive navigation: different tabs for visitors vs members, or tabs that appear after opt-in

### Takeaway
Apple says do not hide or disable tabs; explain empty sections instead. HCI research finds adaptive menus can disorient users and that predictability raises satisfaction. A tab that appears only after enrolling in a private program would also reveal that enrolment to anyone who sees the phone.

### Cited Findings
- Apple: "Don't disable or hide tab bar buttons, even when their content is unavailable ... makes your app's interface appear unstable and unpredictable. If a section is empty, explain why its content is unavailable." — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Apple allows user-chosen tabs on iPad (customisation by the person, not automatic). — [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Gajos et al. (CHI 2008): both predictability and accuracy of an adaptive interface significantly increased satisfaction; accuracy had a stronger effect on performance and utilisation. — [Gajos et al., Predictability and Accuracy in Adaptive User Interfaces](https://www.eecs.harvard.edu/~kgajos/papers/2008/gajos08predictability.shtml); [Microsoft Research summary](https://www.microsoft.com/en-us/research/?p=145411)
- Research summaries: unexpected menu changes "can introduce a temporary performance drop, increase cognitive load"; adaptive approaches criticised as "unpredictable and unreliable"; a common mitigation is a split interface — a clearly marked adaptive area while static menus stay in place. — [Todi et al., CHI 2021 (Aalto)](https://userinterfaces.aalto.fi/adaptive/resources/chi2021-todi-adaptive.pdf); [Gajos CHI 2008 PDF](https://kgajos.seas.harvard.edu/papers/kgajos-chi08-predictability.pdf)

### Inferences
- Guest vs member: keep the same tabs for both; a guest tapping عاداتي should land on an explanatory empty state with sign-in, not be bounced to sign-in or see a different bar. Thekra already does "guest tap → sign-in"; an in-place empty state is the HIG-aligned version.
- Rule (b), private section: do not give تخفَّف its own tab, and do not add a tab when someone enrols. Reasons: minority use; appearing tab = unstable bar (HIG) and = visible disclosure on a shared phone. Put it in a "split" place: a stable tab (عاداتي) with a clearly marked slot (program row) that is empty for non-enrolled members, plus the existing option to hide programs.
- A member-chosen shortcut (e.g. "pin تخفَّف to home" in «خصّص الرئيسية») is the acceptable form of adaptation: it is predictable because the person made it.

### Gaps
- No study found on privacy/disclosure effects of navigation in sensitive-topic apps; the shoulder-surfing argument is inference.
- NN/g's own position on adaptive/personalised navigation was not located in this pass.
