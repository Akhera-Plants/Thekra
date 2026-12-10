# App-level information architecture of Islamic apps and leading habit / wellbeing apps (for five whole-app Thekra directions)

Research date: 2026-12-10. Scope: Islamic apps (Muslim Pro, Quran.com, Tarteel, Pillars, Muslim Pillars, Deen-type trackers, Athan by IslamicFinder, Dorar, HadeethEnc) and habit / wellbeing apps (Headspace, Calm, Fitbit, Day One, Habitify, Structured, Finch, Bearable, Daylio). Fitbit and Day One are not on the original list. I added them because their dated navigation changes are the clearest documented evidence of how content-plus-tracking apps restructure.

Evidence labels used below:
- **[described]**: the developer's own words (help centre, blog, release notes, store listing, the live website).
- **[3rd-party observed]**: press or screen-catalogue sites that captured real screens.
- **[inferred]**: my reasoning, not stated by any source.
- No app was installed or run. Exact bottom-tab names were the hardest fact to source. Store listings and help pages rarely list tab bars, Mobbin needs a login, and several help pages (Headspace, Muslim Pro's main guide) returned 403 errors or only an index to the fetch tool. Where a tab bar is unconfirmed, I say so instead of filling it from memory.

Thekra baseline, from `ia-map.md`, for the writer's reference: the web header has 5 items plus «المزيد» and an avatar menu. The app has 3 tabs (الرئيسية · عاداتي · المزيد). Reading topics are reachable on the app only from the home doors. عاداتي has 5 inner tabs. تخفَّف sits inside عاداتي, while its name collides with the public sins list. Settings live in an avatar menu (web) or under More (app).

## 1. Islamic apps: tab sets, daily loop, content vs tracking split, settings, web version

### Takeaway
Islamic apps fall into three groups. Muslim Pro is a "super-app" that now opens on a Today page, with prayer times, a tracker and a check-in streak at the top. Quran.com, Dorar and HadeethEnc are library-first: reading is fully open, and goals or streaks are a thin layer on top. Pillars and the Deen-type trackers are tracker-first and carry little or no reading content. None of the sources I could reach confirms a full bottom-tab bar for any Islamic app, so the comparison runs on where the daily loop lives, not on tab labels.

### Cited Findings
**Muslim Pro (iOS/Android; ~170M users per press)**
- [described] "When you open the app, you'll see our new Today page, with the prayer time and tracker displayed prominently at the top. Tap the circular 'Streak' button to check in and track today's progress on your Deen journey." This was quoted in a search snippet of the help article. A direct fetch returned only the help-centre index. — [Muslim Pro Help: Guide to the Updated and Enhanced App](https://support.muslimpro.com/hc/en-us/articles/49726715851545-Guide-to-the-Updated-and-Enhanced-App)
- [described] On iOS, features are reached from the Today page: "Navigate to the Today's page in the app, tap on the [More] section, and find the [Widget] icon under [Utility]." The Android article gives a different path: "go to the Today's page, tap [All Features] … under [Utility]". So the Today page is the hub, and the full feature catalogue sits behind a "More" or "All Features" grid grouped into sections such as Utility. — [iOS widget article](https://support.muslimpro.com/hc/en-us/articles/32272726823961-Homescreen-Updated-Widget-iOS); [Android widget article](https://support.muslimpro.com/hc/en-us/articles/34591554495641-Homescreen-Updated-Widget-Android)
- [described] The widget behaves differently by tier. Guest, free and partial-premium users who tap it land on the Prayer Tracker calendar. Only full-premium users can tick prayers directly from the widget. — [Android widget article](https://support.muslimpro.com/hc/en-us/articles/34591554495641-Homescreen-Updated-Widget-Android)
- [described] "The Prayers Tracker and Fasting Tracker within the Journal feature are synchronized with our standalone Prayer Tracker and Fasting Tracker features". The same tracker therefore appears in two places, the Journal and a standalone tracker. — [Muslim Pro Help: Journal](https://support.muslimpro.com/hc/en-us/articles/43195887126681-Journal)
- [described] The store description lists features in this order: Prayer Times and Alerts, then Al Quran (read, listen, memorise), then Qibla and Calendar, then Prayer and Fasting Tracker, then Duas and Dhikr. "More in the app" adds Halal places, Journaling, Ummah Pro (community) and Gamified Quests. — [App Store listing](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451)
- [described] Navigation changes in the release notes: 17.0.x (Feb 2026) added a "Ramadan Companion tab", an iftar countdown and an upgraded Ummah feed. 17.2 (Apr 2026) added Ummah profile bios and following. 17.6–17.7 (Jul–Aug 2026) added Ummah Messages and a refreshed Dua section. 17.10 (Oct 2026) made gender and date of birth editable "in Settings". This is the only explicit tab mention in the notes, and it is a seasonal tab. — [App Store listing, version history](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451)
- [described] Premium covers ad-free use, offline Quran, customisable widgets and lessons, at $12.99/month or $34.99/year in the US. — [App Store listing](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451)

**Quran.com (web, plus iOS/Android apps)**
- [described, live site fetched 2026-12-10] The header holds only a logo, «تسجيل الدخول» and a language picker. The homepage runs in this order: hero (surah list, most popular, donate), «ابدأ القراءة» («مصحفي», Al-Fatihah card, «حدد هدفًا للقراءة»), «افهم القرآن», learning plans, «مواضيع القرآن» (links to Explore), «آية الأسبوع», community (QuranReflect), Quran apps, «آية اليوم» (links to this week's reading calendar), the full 114-surah index, newsletter, footer. — [Quran.com homepage](https://quran.com/)
- [described] The homepage was refreshed on 28 Jul 2026 to add Verse of the Week, Quran in a Year reading, trending reflections, connected apps and recent searches. The Daily Verse moved to its own page. — [Quran.com product updates](https://quran.com/product-updates)
- [described] The tracking layer was added gradually: user accounts (Dec 2021), streaks and reading goals (15 May 2023), Learning Plans (Feb 2024), in-app notifications for streaks, goals and Quran in a Year (20 Sep 2026), and a Reading History monthly calendar that accepts "readings done elsewhere" (13 Sep 2026). Learning Plans gained "Explore, Enrolled, and Completed tabs" on 1 Sep 2026. — [Quran.com product updates](https://quran.com/product-updates)
- [described] Streak rule: reading at least one verse a day keeps the streak, and the day resets on the user's local timezone. Goals can be set in minutes, pages or a verse range, either daily or over a set duration. — [Quran reading streaks](https://quran.com/product-updates/quran-reading-streaks)
- [described] Quran.com spreads features across a family of products instead of one app: the QuranReflect app (Mar 2026), "Connected Quran Apps … that work with your Quran.com account" (Feb 2026), and centralised accounts across Quran Foundation (Nov 2025). — [Quran.com product updates](https://quran.com/product-updates)

**Tarteel (AI recitation and memorisation)**
- [described] V5 added streaks, Quran completion goals, badges and automated progress tracking, framed as "advanced progress tracking and analytics". — [Tarteel blog: V5](https://tarteel.ai/blog/tarteel-v5-ramadan/)
- [described] The store listing covers goal-setting for memorisation, revision or reading, analytics with streaks and heatmaps, and an "Adaptive Mushaf" with verse hiding for memory tests. — [App Store listing](https://apps.apple.com/app/id1391009396)
- [described, older] In March 2020 the app was "redesigned from scratch" with "a clear navigation structure". The post does not name the tabs. — [Tarteel blog: redesign](https://tarteel.ai/blog/tarteel-ships-a-whole-new-redesign--faster-than-ever-search-/)
- [described, older, source attribution uncertain] One earlier update reduced the home screen to two buttons, the microphone (start recitation) and a Quran navigator. This came from a search summary across Tarteel blog results, most likely [Translations, tafsir, bookmarks and more](https://tarteel.ai/blog/translations-tafsir-bookmarks-and-more/). Not verified on the page.

**Pillars: Prayer Times & Qibla (The Pillars Group)**
- [described] The listing emphasises no ads ("adverts don't belong in a prayer app"), privacy, Qibla, calculation methods, notifications, a home-screen widget and a lock-screen widget, a Prayer Tracker, a Fasting Tracker (missed fasts logged with a reason, then marked as made up) and a menstruation pause that stops tracking without breaking the streak. Premium covers themes, Apple Watch support and supporter icons. The current listing does not mention Quran, duas or any tab structure. — [App Store listing](https://apps.apple.com/us/app/-/id1559086853)
- One comparison page in search results said Pillars has reciter audio, Arabic, translation and transliteration Quran views, Names of Allah, and duas in 14 categories. The current App Store listing does not mention any of this, so the claim is **contradicted or unverified**. — [Similarweb comparison (snippet)](https://similarweb.com/app/google/com.pillars.pillars/vs/com.deen); contradicted by [App Store listing](https://apps.apple.com/us/app/-/id1559086853)
- [described] Muslim Pillars is a different app with a similar name. It offers Quran recitation and translation, daily Quran reading tracking with bookmarks, "no ads and no tracking". — [App Store: Muslim Pillars](https://apps.apple.com/us/app/id1529761608)

**Deen-type trackers (small tracker-first apps)**
- [described] Deen Tracker (Bair Island) covers salah logging with daily, weekly and monthly performance, salah goals, Quran recitation logging, a dua and dhikr collection, and offline use. — [App Store](https://apps.apple.com/us/app/id6449619738)
- [described] Deen Tracker: Prayer Times+ has "an all-in-one dashboard" that shows prayers, fasting, Witr, Sunnah and tahajjud on one calendar, with JSON, CSV and PDF export. — [App Store](https://apps.apple.com/app/id6756148134)
- [described] My Deen marks each prayer as Ada, Qaza or Imamat, with a pending-namaz (qada) tracker. Unlimited habits and yearly history are Pro. — [App Store](https://apps.apple.com/us/app/-/id6739484125)
- [described] DeenMode is a prayer streak app with "no accounts and no ads". — [App Store](https://apps.apple.com/app/id6748384528)

**Athan by IslamicFinder**
- [described] Features: prayer times with azan, Athan Stories (short videos), Quran with audio in 45+ languages, Dua and Athkar, Qibla, menstrual mode, Islamic calendar, tasbih, and Hajj and Umrah guides. Premium is $1.99/month or $11.99/year, and Remove Ads is $3.99. The tab bar is not described. — [App Store listing](https://apps.apple.com/app/apple-store/id505858403)

**Dorar (الدرر السنية) and HadeethEnc: Arabic-first reference libraries**
- [described] Dorar ships **one app per encyclopedia**: الموسوعة الحديثية, العقدية, الفقهية, التاريخية, plus المنصة الحديثية. The hadith app offers search with the muhaddithin's rulings, grading, takhrij, short sharh, offline search of the Sahihayn and common hadith, favourites and sharing. The listing says it collects no data. — [Dorar apps page](https://dorar.net/apps); [App Store: الموسوعة الحديثية](https://apps.apple.com/app/id599410474)
- [described, live site fetched] HadeethEnc web navigation: Home, التصنيفات, حول المشروع, دعم الموسوعة, خدمات المطورين, apps, contact, plus search and ~72 languages. Categories are a **flat list of 7 top-level sections with counts**: Quran and its sciences 197, Hadith and its sciences 16, Aqeedah 725, Fiqh 1,820, Virtues and manners 1,022, Da'wah 140, Seerah and history 353. The site has no account, progress, bookmarks or saved reading. — [HadeethEnc home](https://hadeethenc.com/ar/home)
- [described] The HadeethEnc app "does not collect any data". — [App Store: HadeethEnc](https://apps.apple.com/app/id1561038652)

### Inferences
- [inferred] Muslim Pro has moved to a **Today hub with prayer status at the top, one check-in gesture, and the rest behind a feature grid**. This is the "super-app plus Today" pattern. Its weakness shows in its own help pages: the same tracker sits in the Journal and as a standalone feature, and the paths to features differ by platform. Thekra has the same symptoms (heart cards twice, حصيلتي twice, web/app path drift).
- [inferred] Quran.com is the closest Islamic analogue to Thekra's reading half. Its tracking (streaks, goals, Quran in a Year, reading history) was added to a library over 3+ years without adding a tracking tab. Tracking lives inside reading entry points («ابدأ القراءة» → «حدد هدفًا للقراءة»). It also accepts "readings done elsewhere", so the log is not tied to in-app reading.
- [inferred] HadeethEnc's 7 flat categories with visible counts, and Dorar's one-app-per-encyclopedia approach, show that Arabic reference products organise by **subject taxonomy** and stay account-free. Thekra's الطاعات / المعاصي / شعب الإيمان doors are the same kind of taxonomy and need not compete with the practice half for the home screen.
- [inferred] The Pillars-type trackers show that "prayer tracker plus widget plus streak with a menstruation pause" is a complete product. Thekra's prayer tracking (الفرائض in اليوم) already matches it. Its distinctive value is the reading-to-practice link, which none of these trackers has.

### Gaps
- No confirmed bottom-tab names or order for Muslim Pro (2026), the Quran.com mobile app, Tarteel, Athan, Pillars or Dorar. Store screenshots were not readable through the tools, and the Muslim Pro guide page and the screensdesign Muslim Pro page did not return content (index only or 404).
- I found no usable sources for Deenly, Ayah, Sukoon or Sakeenah-type apps, or for Arabic-first apps beyond Dorar and HadeethEnc (e.g. أثر, حصن المسلم, Al-Moazin). Treat them as uncovered.
- Muslim Pro web (if any) and the Tarteel web app were not checked.

## 2. Habit / wellbeing apps: tab sets, daily loop, content vs tracking split, settings

### Takeaway
Habit and wellbeing apps have converged on a **small tab bar built around a Today surface**. Headspace has Today, Explore and a profile tab named after the user. Fitbit has Today, Coach and You. Structured has Inbox, Timeline, AI and Settings. Habitify's main tab is a dated "Journal" with a separate Progress tab. Settings sit inside the profile or "You" tab rather than in their own tab, except in Structured. Content-heavy apps (Calm, Headspace) keep the library in one Explore or Discover tab instead of topic tabs.

### Cited Findings
**Headspace**
- [3rd-party observed, Sep 2021] Earlier structure: a user profile, a **Today** tab, and four topical tabs, **Meditate, Sleep, Move, Focus**. Today held a morning deep breath, a "Wake Up" video, a daily meditation, an afternoon lift and an evening wind-down, plus favourites and recents. Profile held settings (gear), **Stats** (total minutes, streak, sessions), **Buddies** and a **Journey** timeline with a monthly stress check-in. — [Android Authority, 4 Sep 2021](https://www.androidauthority.com/headspace-app-2746501/)
- [described, 5 Jun 2023] "User research convinced the team to strip away that complexity and focus instead on the app's Today tab". Today gives "one-tap access to activities of varying lengths for morning, afternoon, and night", without showing categories. The **Explore** tab is "the gateway to [the] vast bank of content", including the former category tabs. Jeff Birkeland: "There's still simplicity at the surface. But there's an incredible depth of content underneath." — [Apple Developer: Behind the Design: Headspace](https://developer.apple.com/news/?id=fkfnhq8u)
- [described] Headspace's product page describes Today as "a daily playlist of meditations and exercises, plus easy access to favorites you've saved" (search snippet). — [Headspace product updates](https://www.headspace.com/work/product-updates)
- [described] "The Profile tab is now all in 1 section, with the Settings button on the top left corner at all times". Buddies and "Today's Mindful Moment" were being revisited (search snippet; the page returned 403; undated). — [Headspace Help: Updated Profile](https://help.headspace.com/hc/en-us/articles/6096184071323-Updated-Profile)
- [described] The Today tab is being refreshed again: "Starting early June, we will begin rolling out an updated Today Tab", based on member feedback (June 2026; details not retrievable, 403). — [Headspace Help: Refreshed Today Tab Experience June 2026](https://help.headspace.com/hc/en-us/articles/51443842967195-Refreshed-Today-Tab-Experience-June-2026)
- [3rd-party observed, undated] Current tabs include **Today**, **Explore** and a profile tab **labelled with the user's own name**. Today shows top filter buttons and a **vertical timeline of the day's activity cards**, plus promotional cards and goal-based recommendations. — [ScreensDesign: Headspace](https://screensdesign.com/apps/headspace-meditation-sleep/?vs=381606)

**Calm**
- [described, ~Aug 2021] The app was reorganised into **Home, Collections, Discover, Profile**. Home has quick access, daily content and recommendations. Collections are goal- or topic-based. Discover is search. Profile holds "stats, favorites, and history". The reason given was that the library grew large and community feedback asked for easier finding. — [Calm blog: New look, more Calm](https://www.calm.com/blog/new-look-more-calm)
- [described, current help] A **Sleep** tab at the bottom with sub-tabs (Sleep Stories, Meditations, Tools…). Discover is a bottom tab with category icons and search. This suggests Calm later added a content-type tab (Sleep) to the 2021 set. — [Calm Help: Where do I start](https://support.calm.com/hc/en-us/articles/115002474567-What-s-the-best-way-to-use-Calm-Where-do-I-start-)
- [described] On **16 Sep 2025**, Calm launched a standalone **Calm Sleep** iOS app, whose help centre covers Home, Discover and Insights tabs. Calm split a mode into its own app instead of adding more to the main app. — [Calm Sleep press release](https://blog.calm.com/blog/calm-sleep-press-release); [Calm Sleep help category](https://support.calm.com/hc/en-us/categories/35795058154907-Calm-Sleep); [TechCrunch, 16 Sep 2025](https://techcrunch.com/2025/09/16/calm-launches-standalone-ios-app-for-sleep-support)

**Fitbit (tracking plus coaching content; included as change-over-time evidence)**
- [described, 19 Sep 2023] Redesigned around three tabs, "**Today, Coach and You**". Today shows stats, and the user can pick a focus (move more, sleep better, manage stress) that decides which stats appear. Coach is the content and workout library, with Premium content. — [Google blog: Get to know the redesigned Fitbit app](https://blog.google/products-and-platforms/devices/fitbit/fitbit-app-redesign/)
- [3rd-party] These three tabs replaced **Today, Discover, Community, Premium**. Coverage called Coach "a revamped version of the old Discover tab" and said You is where you control data, goals and achievements. A critic noted the redesign removed Groups and Challenges from the interface: "this was a big part of Fitbit's broader appeal." — [TechCrunch, 1 Aug 2023](https://techcrunch.com/2023/08/01/fitbit-is-revamping-its-app-with-a-three-tab-layout/); [Yahoo commentary](https://malaysia.news.yahoo.com/im-disappointed-slick-looking-fitbit-123020662.html)

**Day One (journal; included as change-over-time evidence)**
- [described, 19 Mar 2025, iOS 2025.6] Added **Journals** and **More** tabs "to simplify navigation". Notifications, On This Day, Daily Prompt, Add from Photo Library and **Streaks** moved into More, a hub for secondary features. The Today view is now reached by tapping a date in a journal's Calendar view. — [Day One release notes](https://dayoneapp.com/releases/major-navigation-update-with-journals-more-tab/)

**Habitify**
- [described] The **Journal** tab is the main daily tracking surface. Overall progress lives in a **Progress** tab, and per-habit progress in a Single Progress view. A date bar at the bottom of Journal moves back up to 30 days and previews tomorrow. — [Habitify Help: Journal view](https://intercom.help/habitify-app/en/articles/12520095-understanding-your-journal-view-ios-android-apps); [Habitify Help: track progress](https://intercom.help/habitify-app/en/articles/9387661-track-progress-on-good-habit)
- [described, older page] The web and desktop app has Journal, habit lists and Preferences. The Overall Progress tab "has not been released for the Web & Desktop app", and the Pomodoro timer is not available on the web. The web version is therefore a reduced tracking surface. — [Habitify Help: web/desktop app](https://intercom.help/habitify-app/en/articles/6113651-habitify-web-desktop-app)

**Structured (day planner)**
- [described, v4.0] Tab bar order: "your **Inbox**, next to it your **Timeline**, afterward the **Structured AI** and finally the **Settings**". The Plus button stays fixed. The app opens on the daily Timeline, and a long-press switches to day, week or month. — [Structured Help: What's new in 4.0](https://help.structured.app/en/articles/3232066)

**Finch (pet companion)**
- [described] Features include a goal tracker, guided bullet journal, breathing and quizzes, and "insights … from combined analytics on your mood tracker, bullet journal tags, goal tracker, and quizzes". Finch Plus is a paid tier. — [App Store: Finch](https://apps.apple.com/app/id1528595748)
- [described, developer reply to a review] Repeating goals sit in a hidden feature, "Pet Profile > Tab > My Focus". Users complained that adding goals daily by hand is tedious. In other words, IA centred on the pet buries the recurring-habit set-up. — [App Store: Finch](https://apps.apple.com/app/1528595748)

**Bearable (symptom and mood tracker)**
- [described] The home screen is made of sections (Symptoms, Other Factors, Goals, Health Measurements) that users show or hide through "customise homepage". The daily check-in starts from home. Analysis lives in **Impacts** (correlations, Premium) and **Trends** tabs. Calendar and Timeline views are free. — [Bearable support archive](https://bearable.app/support-archive/page/4/)

**Daylio**
- [described] Users "review all entries in the statistics on charts or the calendar". A newer listing adds a timeline view, calendar activity markers, filtering and search. Tab names are unconfirmed. — [App Store: Daylio](https://apps.apple.com/us/app/daylio-journal-mood-tracker/id1194023242)

### Inferences
- [inferred] Where settings live: Headspace (gear in the profile tab), Fitbit ("You"), Calm (Profile) and Day One (More) all fold settings into a person or More tab. Only Structured gives Settings a tab of its own. Thekra's app (settings under «المزيد») matches the majority. Thekra's web (settings only from the avatar menu) matches Headspace's web-style profile access.
- [inferred] Bearable's "customise homepage" is the same idea as Thekra's «خصّص الرئيسية». The sources do not say how Bearable keeps core paths reachable when a user hides a section. Thekra's known risk is that hiding the doors removes the only app path to reading topics, and nothing in the sources argues for keeping that dependency.
- [inferred] Habitify's two-surface split (Journal for today, Progress for history) maps closely onto Thekra's اليوم and سجلّي. Thekra's extra inner tabs (العادات, الأعمال الدورية, محاسبتي) are management screens that Habitify keeps inside per-habit views and lists.

### Gaps
- No sourced tab bars for **Streaks, Way of Life, Fabulous, Finch or Daylio**. Searches returned only store listings without navigation detail. I deliberately did not fill these from memory.
- The contents of Headspace's June 2026 Today refresh are unknown (403 on the help page).
- Web versions of Headspace and Calm were not checked.

## 3. IA archetypes a whole-app Thekra redesign could follow

### Takeaway
Seven distinct archetypes appear in the evidence: (A) **Today / Library / Me**, (B) **Library-first with a tracking layer**, (C) **Tracker-first single surface**, (D) **Time spine** (prayer times or a timeline), (E) **Topic or mode tabs**, which Headspace dropped, (F) **Companion hub**, and (G) **Constellation of separate apps**, which Calm, Dorar and Quran.com use. A variant, the **Hub with a More grid and seasonal tabs** (Muslim Pro, Day One), can sit on top of several of these. The five Thekra directions are best drawn from A, B, C/D, F-lite and G, with E kept as the counter-example.

### Cited Findings
- **A. Today / Library / Me** (3 to 4 tabs). Headspace has Today, Explore and a profile named after the user. Fitbit has Today, Coach and You. Calm 2021 is a 4-tab variant (Home, Collections, Discover, Profile). — [Apple: Behind the Design](https://developer.apple.com/news/?id=fkfnhq8u); [ScreensDesign: Headspace](https://screensdesign.com/apps/headspace-meditation-sleep/?vs=381606); [Google blog: Fitbit](https://blog.google/products-and-platforms/devices/fitbit/fitbit-app-redesign/); [Calm blog](https://www.calm.com/blog/new-look-more-calm)
- **B. Library-first with a tracking layer.** Quran.com's homepage is reading-first, with goals and streaks attached inside «ابدأ القراءة». HadeethEnc and Dorar are pure libraries organised by subject taxonomy. — [Quran.com](https://quran.com/); [HadeethEnc](https://hadeethenc.com/ar/home); [Dorar apps](https://dorar.net/apps)
- **C. Tracker-first single surface.** Pillars (prayer tracker, fasting tracker, widgets), DeenMode (prayer streak, no accounts), a Deen Tracker variant with one all-in-one calendar dashboard, and Habitify's Journal as the main tab. — [Pillars](https://apps.apple.com/us/app/-/id1559086853); [DeenMode](https://apps.apple.com/app/id6748384528); [Deen Tracker: Prayer Times+](https://apps.apple.com/app/id6756148134); [Habitify Help](https://intercom.help/habitify-app/en/articles/12520095-understanding-your-journal-view-ios-android-apps)
- **D. Time spine.** Structured opens on a daily Timeline. Muslim Pro's Today page puts the prayer time at the top. Headspace Today groups activities by morning, afternoon and night and shows them as a vertical timeline. — [Structured Help](https://help.structured.app/en/articles/3232066); [Muslim Pro guide (snippet)](https://support.muslimpro.com/hc/en-us/articles/49726715851545-Guide-to-the-Updated-and-Enhanced-App); [Apple: Behind the Design](https://developer.apple.com/news/?id=fkfnhq8u)
- **E. Topic or mode tabs.** Headspace's 2021 Meditate, Sleep, Move and Focus tabs were removed after user research. Calm still carries a Sleep tab. — [Android Authority 2021](https://www.androidauthority.com/headspace-app-2746501/); [Apple: Behind the Design](https://developer.apple.com/news/?id=fkfnhq8u); [Calm Help](https://support.calm.com/hc/en-us/articles/115002474567-What-s-the-best-way-to-use-Calm-Where-do-I-start-)
- **F. Companion hub.** Finch centres on a pet. Goals sit under "Pet Profile > Tab > My Focus", and repeating goals are hard to find. — [App Store: Finch](https://apps.apple.com/app/1528595748)
- **G. Constellation of apps.** Calm Sleep became a standalone app in Sep 2025. Dorar runs one app per encyclopedia. Quran.com spreads features across the QuranReflect app, Connected Quran Apps and shared accounts. — [Calm Sleep press release](https://blog.calm.com/blog/calm-sleep-press-release); [Dorar apps](https://dorar.net/apps); [Quran.com product updates](https://quran.com/product-updates)
- **Variant: Hub with a More grid and seasonal tabs.** Muslim Pro reaches features through Today → More / All Features → sections such as Utility, and added a "Ramadan Companion tab" in Feb 2026. Day One moved secondary features, Streaks among them, into a More tab in Mar 2025. — [Muslim Pro iOS widget article](https://support.muslimpro.com/hc/en-us/articles/32272726823961-Homescreen-Updated-Widget-iOS); [Muslim Pro App Store](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451); [Day One release](https://dayoneapp.com/releases/major-navigation-update-with-journals-more-tab/)

### Inferences
- [inferred] Each archetype translated to Thekra, for the five directions:
  1. **Today / Library / Me** (A). Tabs: «اليوم» (the current عاداتي › اليوم, with the daily featured text and moments at the top), «المكتبة» (الطاعات, المعاصي, شعب الإيمان, لحظات, المحفوظات), «أنا» (سجلّي, محاسبتي, صحبة, settings). This closest matches the documented convergence of Headspace and Fitbit. Risk: a guest's Today is empty, so guests need a reading-first Today.
  2. **Library-first with a tracking layer** (B). Reading is the home screen, and each topic page carries its practice action (the current «أضف إلى خطتك» / «تخفَّف من هذه المعصية» pattern). Tracking is one tab («وردي» or «عاداتي»). This follows the Quran.com model and suits the guest and the reader-first user. Risk: the daily loop is one tap further away for committed members.
  3. **Prayer-time spine** (D). Home is the day laid out between the five prayers, with habits, periodic deeds and محاسبة المساء attached to prayer slots and texts appearing in the gaps. It combines Muslim Pro's Today (prayer at the top) with Structured's Timeline and Headspace's morning/afternoon/night grouping. It is distinctive and Islamic-native. Risk: it is harder for users who do not track prayers, and on the web.
  4. **Tracker-first, minimal** (C). One list of today's commitments in the style of Pillars or Habitify's Journal. Content appears only as the one text attached to each habit or moment, and the library becomes a secondary entry point. Risk: it gives up Thekra's reading strength. It is better as a mode, a "focus view", than as the whole app.
  5. **Two doors / constellation-lite** (G, applied inside one app). The app opens on a choice between «اقرأ» and «اعمل», or keeps two clearly separate spaces with their own navigation, in the way Calm split Sleep out and Dorar splits encyclopedias. تخفَّف could live as a separate, discreet space here. That fits the naming collision and privacy need noted in ia-map.md and in the sibling note `quit-apps-private-program.md`.
- [inferred] Archetype E (a tab per topic, such as one each for الطاعات, المعاصي and شعب الإيمان) is what Thekra's web header resembles today. Headspace's documented reversal of exactly this pattern is the strongest single piece of evidence against keeping it.
- [inferred] Archetype F (companion hub) fits Thekra's «بستان العادات» garden. Finch's buried "My Focus" warns against making the garden the entry point for habit set-up. Better to keep it as a reward or reflection view.

### Gaps
- No source compares retention or engagement across these archetypes. Claims that one "works better" rest on the teams' own statements (Headspace) and press, not on published metrics.
- No primary source documents a prayer-time-spine home in a shipped Islamic app beyond "prayer time at top of Today". The full spine is a design extrapolation.

## 4. Which archetype handles content-plus-tracking best, and what changed over time

### Takeaway
The best-documented moves all go the same way. Apps with both content and tracking moved **from topic tabs to a single Today surface, plus one library tab, plus one personal tab**: Headspace (2021 → 2023, refreshed again in Jun 2026), Fitbit (4 tabs → 3 in Sep 2023) and Muslim Pro (to a Today page with a check-in streak). Secondary features went into a More hub (Day One 2025). Big modes were sometimes split into separate apps (Calm Sleep 2025). Library-first products (Quran.com) took the other route and added tracking inside the reading flow without adding a tracking tab.

### Cited Findings
- Headspace 2021: Today plus Meditate, Sleep, Move and Focus tabs. In 2023, user research led the team to strip the categories and focus on Today, with Explore holding the depth. A further Today refresh began rolling out in June 2026. — [Android Authority 2021](https://www.androidauthority.com/headspace-app-2746501/); [Apple, 5 Jun 2023](https://developer.apple.com/news/?id=fkfnhq8u); [Headspace Help, Jun 2026](https://help.headspace.com/hc/en-us/articles/51443842967195-Refreshed-Today-Tab-Experience-June-2026)
- Fitbit went from Today, Discover, Community and Premium to Today, Coach and You (Sep 2023), with a customisable Today focus. The cost was losing community surfaces (Groups and Challenges), which drew criticism. — [TechCrunch](https://techcrunch.com/2023/08/01/fitbit-is-revamping-its-app-with-a-three-tab-layout/); [Google blog](https://blog.google/products-and-platforms/devices/fitbit/fitbit-app-redesign/); [Yahoo commentary](https://malaysia.news.yahoo.com/im-disappointed-slick-looking-fitbit-123020662.html)
- Calm went to Home, Collections, Discover and Profile (~2021), later showed a Sleep tab, and spun Sleep out as its own app (Sep 2025). — [Calm blog](https://www.calm.com/blog/new-look-more-calm); [Calm Help](https://support.calm.com/hc/en-us/articles/115002474567-What-s-the-best-way-to-use-Calm-Where-do-I-start-); [Calm Sleep release](https://blog.calm.com/blog/calm-sleep-press-release)
- Muslim Pro moved to a Today page with prayer time, tracker and a Streak check-in at the top, plus a seasonal Ramadan Companion tab (Feb 2026), and a growing social layer (Ummah profiles, messages, 2026). — [Muslim Pro guide (snippet)](https://support.muslimpro.com/hc/en-us/articles/49726715851545-Guide-to-the-Updated-and-Enhanced-App); [App Store](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451)
- Quran.com added streaks (2023), learning plans (2024) and notifications plus a reading-history calendar (2026) without a dedicated tracking area in the header. Its header is still just logo, sign-in and language. — [Quran.com product updates](https://quran.com/product-updates); [Quran.com](https://quran.com/)
- Day One moved Streaks and other secondary features into a new More tab (Mar 2025) "to simplify navigation". — [Day One release](https://dayoneapp.com/releases/major-navigation-update-with-journals-more-tab/)

### Inferences
- [inferred] For a product whose members come daily but whose visitors come to read, the evidence favours **A (Today / Library / Me) for members, with a reading-first Today for guests**. That is a hybrid of A and B, close to what Thekra's home already tries to be, but with the library given a real tab on the app instead of hiding behind home doors.
- [inferred] Fitbit's community loss is a direct warning for «صحبة». When a 3-tab consolidation folds the social layer into "You", social use can drop. If صحبة matters, it needs a visible place on the Today surface (Thekra already shows «صحبتك: n حضروا اليوم» on app اليوم).
- [inferred] Muslim Pro's seasonal tab suggests a cheap way to handle Ramadan, Dhul-Hijjah and similar seasons (Thekra's «مناسبة قريبة»): a time-limited surface instead of a permanent tab.

### Gaps
- No published before-and-after metrics for any of these redesigns.
- No dated source for when Muslim Pro introduced the Today page. The help article is undated in what I could retrieve.

## 5. How these apps treat the signed-out visitor vs the member

### Takeaway
Reading libraries keep all content open with no account (HadeethEnc and Dorar have no accounts at all). Quran.com keeps reading and even learning plans open, and asks for sign-in only when a user sets a goal or saves something, letting them start a reflection draft before signing in. Small Islamic trackers often have no accounts at all. Muslim Pro distinguishes guest, free and premium, and gates convenience (tick-from-widget, offline Quran) rather than core reading.

### Cited Findings
- HadeethEnc has no sign-in, account, progress or bookmarks. The only sign-up is an optional mailing list. — [HadeethEnc home](https://hadeethenc.com/ar/home)
- Dorar's hadith app collects no data, per its store privacy label. — [App Store: الموسوعة الحديثية](https://apps.apple.com/app/id599410474)
- Quran.com: "Learning Plans … open access without registration" (5 Jan 2026). Visitors "can start a reflection before signing in; the draft is saved after sign-in" (11 Jun 2026). Translation feedback is for logged-in users only (11 Jan 2026). On the homepage, «حدد هدفًا للقراءة» leads to a sign-in prompt. — [Quran.com product updates](https://quran.com/product-updates); [Quran.com](https://quran.com/)
- Muslim Pro: guest, free and partial-premium users who tap the tracker widget go to the Prayer Tracker calendar. Only full-premium users can tick prayers directly. Offline Quran is premium. — [Android widget article](https://support.muslimpro.com/hc/en-us/articles/34591554495641-Homescreen-Updated-Widget-Android); [App Store](https://apps.apple.com/us/app/muslim-pro-quran-prayer-times/id388389451)
- DeenMode has "no accounts and no ads". Pillars describes avoiding data collection and lists no sign-in. — [DeenMode](https://apps.apple.com/app/id6748384528); [Pillars](https://apps.apple.com/us/app/-/id1559086853)

### Inferences
- [inferred] Quran.com's "start before signing in, saved after sign-in" pattern transfers directly to Thekra. A guest could tap «أضف إلى خطتك» or start نية اليوم, do the action, and be asked to sign in only to keep it. This beats Thekra's current app behaviour, where a guest tapping عاداتي is sent straight to sign-in (per ia-map.md).
- [inferred] For تخفَّف, the account-free trackers (DeenMode, Pillars) show that some Muslim users value no-account, no-data tools. This supports a local-first or discreet treatment of the private program, in line with the sibling note on quit apps.

### Gaps
- I did not retrieve sources on what Headspace, Calm, Habitify, Finch or Bearable show to signed-out users (paywall or onboarding before content). One Bearable support page titled "Why do I need to create an account?" appeared in search results, but the archive page I fetched did not contain its text.
