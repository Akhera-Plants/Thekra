# Utility screens for Thekra (ذكرى): reference products and patterns to borrow or avoid

Research date: 2026-12-03. Method: primary pages were opened with WebFetch or in a live browser (Quran.com, Linear, Thmanyah, Readwise were opened and screenshotted in a browser on this date). Pages that refused automated fetching (HTTP 403) are marked "[not opened: 403, from search summary]"; treat those claims as secondhand.

## 1. Settings and privacy: how reference products structure settings and explain privacy/encryption

### Takeaway
The strongest references keep settings few, grouped and plain-worded: Apple's HIG says to minimise settings and not duplicate system ones, Day One and Pillars explain privacy in one or two plain sentences ("we can't read it", "your location goes nowhere"), and Signal adds a confirmation with a consequence sentence before turning a protection off. None of the sources reviewed favour a card per setting; the canonical structure is a grouped list.

### Cited Findings
- Apple HIG (Settings): "Minimize the number of settings you offer"; too many settings "can make the experience feel less approachable" and make a setting hard to find. — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings) (fetched via its JSON data endpoint)
- Apple HIG: task-specific options belong "in the screens they affect"; the settings area holds "general, infrequently changed settings" (account options are given as an example). — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings)
- Apple HIG: "Respect people's systemwide settings and avoid including redundant versions of them"; an app "can detect whether people are currently using Dark Mode" instead of asking. Duplicating global options "is likely to confuse people". — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings)
- Apple HIG: aim for defaults that "give the best experience to the largest number of people" so people need no adjustments before starting. — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings)
- Day One explains E2EE in plain words: Day One "never has access to it, which means your journal data cannot be read by our servers or by Day One employees"; the consequence of key loss is stated plainly: "If the key is lost, encrypted journal stored in the Day One Sync cannot be decrypted." — [Day One, End-to-End Encryption FAQ](https://dayoneapp.com/guides/security/end-to-end-encryption/)
- Day One puts key controls under Settings > Sync > Advanced (iOS: "Only Store Encryption Key in Keychain"; Mac: "Automatically save key to iCloud"), i.e. encryption detail is one level deep, not on the top settings screen. It also states honestly that its iCloud copy of the key is not end-to-end encrypted even with Advanced Data Protection. — [Day One, End-to-End Encryption FAQ](https://dayoneapp.com/guides/security/end-to-end-encryption/)
- Day One key backup paths per platform (iOS: Sync > View Encryption Key > Backup Manually; web: Settings > Account > Encryption Key > View/Back up), with backup options including iCloud, Google Drive, email, PDF, print, copy. — [Day One, Keeping Your Encryption Key Safe](https://dayoneapp.com/guides/tips-and-tutorials/keeping-your-day-one-encryption-key-safe/) [search summary of the page, not opened in full]
- Signal Desktop's Screen security is on by default on Windows 11; turning it off "always" shows a warning that needs confirmation: "Disable screen security? If disabled, this may allow Microsoft Windows to capture screenshots of Signal and use them for features that may not be private." Path: Settings → Privacy → Screen security. Post dated 21 May 2025. — [Signal blog, "By Default, Signal Doesn't Recall"](https://signal.org/blog/signal-doesnt-recall/)
- Signal iOS app-switcher cover is a toggle named "Hide Screen in App Switcher" under Privacy; when on, a blue privacy screen with the Signal logo covers chat content (Android: "Screen Security"). — [Signal Support, Screen Security](https://support.signal.org/hc/en-us/articles/360043469312-Screen-Security) [not opened: 403, from search summary]
- Pillars (prayer app) privacy copy is a question-and-answer in plain words: where does location data go? "Nowhere"; prayer times and Qibla are computed on the phone; it treats user data "as an amaanah"; "Download it and it just works" (no account needed). — [Pillars website](https://thepillarsapp.com/)
- Pillars App Store listing says "Privacy-Focussed" and "avoid[s] collecting it in the first place", yet its App Privacy label lists data "Not Linked to You" (identifiers, usage, diagnostics). An older BuzzFeed piece and a search snippet said the label showed no data collected; the current listing says otherwise. — [Pillars, App Store](https://apps.apple.com/us/app/-/id1559086853); older claim: [BuzzFeed News](https://www.buzzfeednews.com/article/ikrd/pillars-app) [not opened]
- Tarteel's App Store privacy label lists data linked to identity (purchases, email, support content, user ID) and the line "Tarteel does not sell your data." — [Tarteel, App Store](https://apps.apple.com/us/app/tarteel-quran-memorization/id1391009396)

### Inferences
- Borrow for Thekra Settings: a single grouped list (المظهر، اللغة، الحساب، الخصوصية، التذكيرات) with plain section headers, no card per row. Appearance should default to "تلقائي (حسب الجهاز)" and offer override only, per HIG's "detect Dark Mode" rule. Quran.com itself shows "تلقائي" as its theme option in its footer (seen on the 404 page below).
- Borrow Day One's two-sentence encryption explainer pattern for Thekra's privacy screen: what is encrypted, who can't read it, and the honest consequence (e.g. on sign-out the local key is wiped, so the data on this device can't be read until you sign in again). Keep technical detail one level deeper ("التفاصيل التقنية").
- Borrow Signal's pattern for protections that are on by default: turning off the app-switcher cover or encryption-related options should open a confirmation that states the concrete consequence in one sentence, not a generic "Are you sure?".
- Borrow Pillars' Q&A privacy copy ("أين يذهب موقعك؟ لا مكان") and the amanah framing ("نعامل بياناتك كأمانة"), which fits Thekra's tone; avoid Pillars' mismatch between the marketing claim and the store label. Thekra's claims must match its real data flow.

### Gaps
- iOS Settings, Health privacy screens, Things 3, Bear, 1Password, Proton, Quran.com settings, and Muslim Pro settings structure were not opened in this pass (1Password's sign-out support URL returned 404). No source here describes "wipe local key on sign-out" copy; that copy has to be written from Thekra's own behaviour.
- Settings search: no source reviewed recommends search for a small settings set; Apple's guidance to minimise settings suggests it is unnecessary at Thekra's size (inference, not a cited rule).

## 2. Notifications and reminders: picking times, prayer-relative offsets, and asking for push permission in context

### Takeaway
Islamic apps anchor reminders per prayer (bell icon next to each prayer, then sound type and an "x minutes before" offset); wellness apps use a simple hour/minute wheel. Platform guidance is consistent: ask for permission only when the user turns on a reminder, allow at most one neutral "Continue" pre-screen on iOS, and if the user declines, degrade quietly with a specific inline message rather than nagging.

### Cited Findings
- Muslim Pro: in Prayers, tap the bell/sound icon next to each of the five prayers → "Pre-Adhan reminder" → choose minutes → Done. The help page does not list the minute values. — [Muslim Pro Help, reminder ahead of each prayer](https://support.muslimpro.com/hc/en-us/articles/360029518552-How-to-receive-reminder-ahead-of-each-prayer-time)
- Pillars: "A calm reminder for each prayer, set the way you want it for each one, with a simple buzz or a partial or full athan"; the full athan uses "the iOS alarm system so it sounds even when your phone is on mute." — [Pillars website](https://thepillarsapp.com/)
- Pillars App Store: "Prayer Notifications – get notified for each prayer time throughout the day"; settings include madhab for Asr and "Multiple Calculation Methods"; Lock Screen widget shows current and next prayer. Version 3.3.28 (listed "1d ago" on 2026-12-03). — [Pillars, App Store](https://apps.apple.com/us/app/-/id1559086853)
- Calm: Profile > Settings > Mindful Reminders, toggle on, then "Scroll to choose your preferred hour and minute"; reminders are push notifications, Focus/Do Not Disturb can silence them, and a schedule change can take up to 24 hours to apply. — [Calm Support, How to Set Reminders](https://support.calm.com/hc/en-us/articles/360008620774-How-to-Set-Reminders) and [Calm Support, receiving reminders](https://support.calm.com/hc/en-us/articles/115005140873-How-to-Make-Sure-You-re-Receiving-Reminders) [not opened: 403, from search summary]
- Duolingo's own blog describes an ML system that picks the reminder to send each learner each day (a bandit with lesson completion as reward). — [Duolingo Blog, "Hi, it's Duo"](https://blog.duolingo.com/hi-its-duo-the-ai-behind-the-meme/) [from search summary, not opened]. A third-party analysis says Duolingo's push prompt is criticised as coming too early in onboarding. — [ngrow.ai analysis](https://www.ngrow.ai/blog/decoding-duolingo-analyzing-the-effectiveness-of-their-push-notification-strategy) [secondhand, not opened]
- Apple HIG (Privacy): "Request permission only when your app clearly needs access"; "Avoid requesting permission at launch". A custom pre-alert screen is allowed but must have "only one button", titled like "Continue" or "Next"; no close/cancel, no incentives, no "Allow"-titled button, no image of the system alert, no visual cue pointing at the Allow button. — [Apple HIG, Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)
- Apple HIG (Privacy) purpose strings: "a brief, complete sentence that's straightforward, specific"; good: "The app records during the night to detect snoring sounds."; bad: "Microphone access is needed for a better experience." — [Apple HIG, Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)
- Apple HIG (Managing notifications): apps "must also provide an in-app settings screen that lets people change their choice"; marketing notifications need explicit opt-in and must never use Time Sensitive. — [Apple HIG, Managing notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications)
- Android: "Ask for a permission in context, when the user starts to interact with the feature"; the educational UI must include a "cancel" or "no thanks" option; on denial "Show a message where the feature's results or data would have appeared", "Be specific", "Don't block the user interface", and avoid "persistent nagging". Two denials are treated as permanent. Android's code sample also says not to link to system settings to try to change the user's mind. — [Android Developers, Request runtime permissions](https://developer.android.com/training/permissions/requesting)
- Note the platform conflict: iOS forbids a cancel button on a pre-alert screen ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/privacy)); Android requires a cancel/"no thanks" option in the rationale UI ([Android Developers](https://developer.android.com/training/permissions/requesting)).
- Web push (web.dev): patterns are a double permission (custom in-page prompt first, browser prompt only on accept), a contextual ask after the user has invested, a settings-panel checkbox (Google I/O site: no prompt on first load), or a passive footer toggle; "don't ask for permission as soon as the user opens your site." Once blocked, the site cannot re-ask. — [web.dev, Permission UX](https://web.dev/articles/push-notifications-permissions-ux) (undated in the fetched text; an older article)

### Inferences
- Borrow the Muslim Pro/Pillars per-prayer row: each prayer is a row with its own reminder control, and the offset is a choice like "بعد الفجر بـ ١٠ دقائق" / "قبل المغرب بـ ٥". For Thekra (dhikr reminders rather than athan), a reminder can be "anchored" to a prayer (بعد الفجر، بعد العصر) or set to a clock time with a wheel picker (Calm pattern). Show both as two segmented options in one sheet, not two separate screens.
- Borrow the web.dev double-permission flow for web push: the user taps "ذكّرني" on a reminder, an inline explainer says in one sentence what will arrive and when, then the browser prompt. Never prompt on first load.
- On iOS (Expo), the pre-prompt must have a single "متابعة" button; on Android/web include "ليس الآن". Branch by platform instead of one shared screen.
- Denied state: show a specific inline note in the reminders list ("التنبيهات متوقفة من إعدادات المتصفح، لذلك لن تصلك هذه التذكيرات") with a short how-to, not a full-screen block and not a repeated prompt.
- Avoid Duolingo-style guilt copy and engagement-optimised timing; Thekra's tone is calm (Pillars' "calm reminder" wording is the closer model).
- Calm's note that a schedule change can take up to 24 hours suggests telling the user when a changed time takes effect, if Thekra's web push scheduling has any delay.

### Gaps
- Exact pre-adhan minute options in Muslim Pro and Athan apps were not confirmed (the help page doesn't list them).
- Headspace's reminder UI and Pillars' in-app pre-permission screen were not opened.
- Duolingo's claim that users choosing their own time performed worse comes only from an unofficial mirror; not used as a finding.

## 3. Saved items (favorites)

### Takeaway
Quran.com is the most relevant reference: one bookmark icon on every verse opens a picker that saves to one or several collections, lets the user create a collection on the spot, and sorts selected and recently updated collections first; a default "Favorites" collection exists behind the scenes. Greentech's Quran app separates collections (many items, by topic) from pins (one item, replaced when updated) and notes.

### Cited Findings
- Quran.com (31 Jan 2026): the bookmark icon on any verse and in Study Mode saves to "one or multiple collections"; a new collection can be created instantly in the same flow; collections are "intelligently sorted, showing selected and recently updated collections first"; verses can be removed at any time. The post does not say whether it is a modal or sheet, nor describe an empty state. — [Quran.com product update, Save verses to collections](https://quran.com/product-updates/save-verses-to-collections-organize-your-quran-study)
- Quran.com collections first shipped in Sept 2022: unlimited collections, one bookmark in many collections, sort by recent or alphabetical. — [Quran.com, Introducing bookmarks collections](https://font-exp.quran.com/product-updates/introducing-bookmarks-collections) [from search summary, not opened]
- Quran Foundation API: favouriting an ayah uses a default collection ID, a virtual "Favorites" collection used by Quran.com. — [Quran Foundation API, collections](https://api-docs.quran.foundation/docs/user_related_apis_versioned/collections/) [from search summary, not opened]
- Greentech Quran app Library: Collections are folders grouping ayahs by topic ("Salah or Zakat"); Pins hold one ayah and saving a new one replaces the previous (for recitation progress), with a name; Notes are grouped by surah automatically. — [Greentech Apps Foundation support](https://gtaf.org/support/how-do-i-use-the-library-collections-pins-and-notes/)
- Are.na browser extension: choose a channel and "Save to Channel"; a new private channel can be created from the search field. — [Are.na Help, browser extension](https://help.are.na/docs/getting-started/browser-extension) [from search summary, not opened]
- NN/g empty-state guideline example: DataDog's empty favourites reads "Star your favorites to list them here", teaching the feature at the moment it is relevant. — [NN/g, Designing Empty States in Complex Applications (2021)](https://www.nngroup.com/articles/empty-state-interface-design/)

### Inferences
- Borrow for Thekra المحفوظات: one save icon on each text card; a single tap saves to a default "المفضلة" (like Quran.com's virtual Favorites); a long press or a second step opens a picker for named collections with "مجموعة جديدة" inline and recent collections first. Start with just the default list if collections are not planned yet.
- Empty saved list: one line naming the icon the user should tap (NN/g/DataDog pattern), e.g. "اضغط على علامة الحفظ بجانب أي ذكر ليظهر هنا", plus a link back to reading. No illustration needed.
- The "pin" concept (one item, replaced) maps to "آخر موضع قراءة" if Thekra ever adds one; keep it separate from favourites.

### Gaps
- Readwise Reader and Pocket saved-item screens and empty states were not found in primary sources (search returned pricing/feature reviews only). Pocket's current status in late 2026 was not checked.

## 4. Auth: login, register, password reset

### Takeaway
Quran.com (Arabic, live) uses one centred card with a segmented switch between "تسجيل الدخول" and "إنشاء حساب", email+password, a "هل نسيت كلمة السر؟" link, social sign-in, and a short trust line explaining the account is free and run by a nonprofit. Linear goes further: a provider list with "Continue with email" and "Log in with passkey", no password field on the first screen.

### Cited Findings
- Quran.com login (opened 2026-12-03, Arabic UI, dark theme): heading "سجل الدخول باستخدام حساب قرآن (Quran ID)"; sub-line "استخدم حساب قرآن (Quran ID) لتسجيل الدخول إلى Quran.com."; a segmented control "تسجيل الدخول / إنشاء حساب"; email and password fields; "هل نسيت كلمة السر؟"; primary "تسجيل الدخول"; "أو تابع باستخدام Google أو Apple أو Facebook." as three icon buttons; trust line "حساب مجاني من مؤسسة Quran Foundation، المؤسسة غير الربحية القائمة على Quran.com."; consent line "بمتابعتك، فإنك توافق على الشروط وسياسة الخصوصية."; and a "رجوع" link below the card. — [Quran.com login (ar)](https://quran.com/ar/login)
- Quran.com reset (opened 2026-12-03): title "استرداد حساب قرآن"; heading "هل نسيت كلمة السر؟"; one line "أدخل بريدك الإلكتروني وسنرسل إليك تعليمات إعادة تعيين كلمة المرور."; one email field; button "تأكيد"; same trust and consent lines and "رجوع". — [Quran.com forgot password (ar)](https://quran.com/ar/forgot-password)
- Linear login (opened 2026-12-03): heading "Log in to Linear"; stacked options "Continue with Google", "Continue with email", "Continue with SAML SSO", "Log in with passkey"; footer "Don't have an account? Sign up or learn more". Before hydration the page showed only "Loading…" on a dark gradient for several seconds. — [Linear login](https://linear.app/login)

### Inferences
- Borrow Quran.com's Arabic microcopy and structure almost directly: segmented login/register in one card, a single-field reset screen with one sentence of explanation, and a one-line trust statement (for Thekra: who runs it and that the account is free). Thekra's reset copy should also say what happens next ("تحقق من بريدك؛ قد تصل الرسالة خلال دقائق") on the confirmation state, which Quran.com's form page does not show (its success state was not tested).
- Borrow Linear's restraint: one heading, few options, no marketing panel beside the form. Passkeys are a later option; the point to copy is "Continue with email" as identifier-first, asking for the password on the next step only if needed.
- Avoid Linear's text-only "Loading…" on a blank screen for auth; Apple HIG says to show something immediately (see section 5).
- For Thekra's privacy model, the register screen is the natural place for one sentence on encryption ("نصوصك المحفوظة مشفّرة ولا يمكننا قراءتها"), mirroring Day One's phrasing.

### Gaps
- Notion's login could not be captured (the browser pane redirected unexpectedly); Tarteel's and Arc's auth screens were not opened. No magic-link flow was observed first-hand in this pass.
- Quran.com's register form fields, reset success state, and error messages were not tested (would require submitting forms).

## 5. System states: loading, empty, error with retry, offline, 404

### Takeaway
The best Arabic references are plain and helpful: Quran.com's 404 says "الصفحة غير موجودة" with two actions (back, home) and a report-bug link; Thmanyah's 404 replaces the error with two honest questions ("هل وصلت إلى هنا من صفحة في موقع ثمانية؟") and asks the reader to tell them the broken link. Platform guidance: show placeholders immediately, never show "no results" while still loading, and an offline page should offer a manual retry and reload automatically when back online.

### Cited Findings
- Quran.com 404 (opened 2026-12-03, HTTP 404, Arabic, dark): centred heading "الصفحة غير موجودة"; primary button "الرجوع للخلف"; secondary link "انتقل إلى الصفحة الرئيسية"; small line "إذا استمرت المشكلة، من فضلك أبلغ عن الخطأ"; the full site header and footer stay in place (navigation, theme "تلقائي", language). No illustration. — [Quran.com 404 example](https://quran.com/ar/zzz-missing-page)
- Thmanyah 404 (opened 2026-12-03, title "هذه الصفحة غير موجودة - 404", light): no big "404" graphic; two short sections, "هل وصلت إلى هنا من صفحة في موقع ثمانية؟" (tell us the page so we fix the link; "أحيانًا تتغير الصفحات وننسى تحديثها.") and "هل وصلت لهذه الصفحة من موقع آخر؟" (send us the page; "قد نستطيع إصلاحها. أحيانًا نقدر."); full site nav kept. — [Thmanyah 404 example](https://thmanyah.com/zzz-missing)
- Readwise 404 (opened 2026-12-03) rendered an empty page with no title or text in the browser. — [Readwise 404 example](https://readwise.io/zzz-missing) (may be a rendering failure in the test browser; treat as unverified)
- Apple HIG (Loading): "The best content-loading experience finishes before people become aware of it"; "Show something as soon as possible" (placeholders replaced as content arrives) because an empty screen reads as a problem; use determinate/indeterminate system indicators when loading takes more than a moment; a custom loading view is suggested for games. — [Apple HIG, Loading](https://developer.apple.com/design/human-interface-guidelines/loading)
- NN/g (Kate Kaplan, 19 Sep 2021): empty states should (1) communicate system status, (2) act as learning cues, (3) give direct pathways (a button or link); a "No records" message shown while content is still loading is "especially harmful". — [NN/g, Designing Empty States in Complex Applications](https://www.nngroup.com/articles/empty-state-interface-design/)
- web.dev offline fallback (24 Sep 2020): the offline page can be "a simple branded page"; the sample has a Reload button, reloads on the `online` event, and polls the server every 2.5 s for the case where the device is online but the server isn't. Example: trivago's offline page with a game, a Reconnect button and an auto-reconnect countdown. — [web.dev, Offline fallback page](https://web.dev/articles/offline-fallback-page)
- Android: on permission denial, show a specific message "where the feature's results or data would have appeared" and don't block the UI with a full-screen warning (an analogous rule for feature-level error states). — [Android Developers, Request runtime permissions](https://developer.android.com/training/permissions/requesting)

### Inferences
- Thekra 404: borrow Quran.com's structure (keep the shell, one heading, back + home) and Thmanyah's honest voice. A Thekra-flavoured variant could put a short dhikr line under the heading instead of an illustration, provided it is not a gimmick.
- Offline (web PWA and Expo): a branded but quiet page with one sentence ("لا يوجد اتصال؛ المحفوظ على جهازك ما زال متاحًا" if saved texts are cached), a "إعادة المحاولة" button, and automatic reload on reconnect. Skip trivago-style games; they don't fit a calm product.
- Loading: use skeleton placeholders shaped like the real text blocks (Arabic lines of varying length) rather than a spinner or a blank screen with "جارٍ التحميل…" (Linear's pre-hydration state is the thing to avoid).
- Error with retry: inline in the failed section with a specific message and a retry button, keeping the rest of the screen usable; never show the empty-state message while a request is still in flight.

### Gaps
- Medium's 404 and Quran.com's offline/loading states were not captured. No primary source found for "branded loaders that are not spinners" in reading products specifically; Apple's custom-loading advice targets games.

## 6. The "More" screen / drawer

### Takeaway
Apple's HIG treats overflow as a cost: avoid overflow tabs, keep five or fewer, and prefer a sidebar on larger screens; the iOS "More" tab "makes it harder for people to reach and notice content". The overflow screen should therefore hold only rarely used destinations, grouped, with the frequent ones promoted to tabs.

### Cited Findings
- Apple HIG (Tab bars): "Avoid overflow tabs"; on iOS/iPadOS the trailing tab becomes a More tab that reveals remaining items in a list, and "The More tab makes it harder for people to reach and notice content on tabs that are hidden, so limit scenarios in your app where this can happen." — [Apple HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Apple HIG: customisable tab sets should default to "five or fewer"; for complex structures "consider a sidebar or a tab bar that adapts to a sidebar". — [Apple HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Apple HIG: keep the tab bar visible across sections (modals excepted), and "Don't disable or hide tab bar buttons, even when their content is unavailable"; explain why a section is empty instead. — [Apple HIG, Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Apple HIG (Settings, watchOS): instead of system settings, offer "a small number of essential options at the bottom of the main view" or a More menu. — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings)
- Quran.com's site footer (seen on its 404) groups overflow into three labelled columns: "تصفّح" (home, radio, reciters, about, developers, product updates, feedback, help, donate), "مشاريعنا" (sister projects), and "الروابط الأكثر شيوعًا", plus legal links and theme/language controls at the bottom. — [Quran.com 404 example](https://quran.com/ar/zzz-missing-page)

### Inferences
- Thekra's "المزيد" should be a plain grouped list: account & settings at top, then content destinations used less often, then about/help/privacy/feedback, then sign-out last and separated. Quran.com's three named groups are a good model for the web footer/drawer.
- If "المزيد" holds something used daily (e.g. المحفوظات or التذكيرات), it should be a tab instead, per HIG.

### Gaps
- No primary source found showing Muslim Pro's, Tarteel's or Pillars' current "More" screen layout; Mobbin/Page Flows pages were not opened (likely login-walled).

## 7. Patterns that read as templated / AI-made

### Takeaway
Few primary sources name "AI-looking" UI directly. What the sources do support: decorative or mirrored permission screens are prohibited on iOS, vague "for a better experience" copy is the HIG's example of bad wording, blank or misleading states harm trust, and too many settings make an app feel less approachable. The reference products here (Quran.com, Thmanyah, Day One, Signal) all use plain lists and text-first states with no illustrations.

### Cited Findings
- Apple HIG: a pre-permission screen must not mirror the system alert, show an image of it, use "Allow", or add visual cues pointing at Allow. — [Apple HIG, Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)
- Apple HIG: "Microphone access is needed for a better experience." is the example of a vague, passive justification to avoid. — [Apple HIG, Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)
- Apple HIG: too many settings "can make the experience feel less approachable". — [Apple HIG, Settings](https://developer.apple.com/design/human-interface-guidelines/settings)
- NN/g: totally blank containers reduce confidence; "No records" while loading is harmful. — [NN/g, Empty states](https://www.nngroup.com/articles/empty-state-interface-design/)
- First-hand observation: Quran.com's and Thmanyah's 404s have no illustration, no emoji, no oversized "404" number; Quran.com's login has no icon chips beside fields and uses icons only on the three social buttons. — [Quran.com 404](https://quran.com/ar/zzz-missing-page), [Thmanyah 404](https://thmanyah.com/zzz-missing), [Quran.com login](https://quran.com/ar/login)
- Counter-example worth noting: Quran.com's footer CTA uses an emoji ("حافظ على صلتك بالقرآن الكريم ❤️"). — [Quran.com 404 example](https://quran.com/ar/zzz-missing-page)

### Inferences
- Avoid for Thekra: a card per setting, a coloured icon chip on every settings row, emoji or generic illustrations on empty/404/offline states, "for a better experience" copy in permission prompts, and a full-screen "notifications are off" blocker.
- Borrow instead: text-first states with one specific sentence and one action, icons only where they carry meaning (the save icon, the social providers), and Thmanyah's conversational honesty as the voice reference.

### Gaps
- No primary design-system or research source was found that names "icon chips on every row" or "card-per-setting" as templated; those remain the owner's/skill's heuristics, not cited findings.
