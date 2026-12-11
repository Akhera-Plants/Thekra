# Reference patterns for «صحبة» (small private group) and «تخفَّف من ذنب» / «لحظة مجاهدة» (private urge help)

Scope note: visual and interaction design only. No religious or clinical wording is proposed here. All sources were opened or retrieved on 2026-12-03. Most evidence comes from App Store listings, vendor help centres and press; I could not open in-app screenshots (store pages returned no caption text), so layout claims below are limited to what those pages state in words. Store listings are vendor marketing copy; reviews are single-user reports.

## 1. Small-group accountability: how presence/check-in is shown, how invites and group creation work

### Takeaway
The respectful references cap the circle size on purpose (Locket: 20), require mutual acceptance (Apple Fitness, Strava invite-only clubs), show per-person state rather than a ranking (Apple rings per friend; HaTeam "who has completed which pages"), and give each member quiet exits (mute, hide my activity, remove). The weak spots to avoid are the head-to-head scoring layers that sit on top (Apple's 7-day competitions with points, Habitica-style quest gating that waits on every member).

### Cited Findings
**Apple Fitness / Activity sharing (presence per person, private controls)**
- Invite is person-to-person from contacts: Activity app → Sharing button → "Invite a Friend" → pick a contact; on iPhone, Fitness → Sharing tab → plus icon → Invite a Friend. — [Apple Watch User Guide](https://support.apple.com/guide/watch/apd68a69f5c7); [Apple support search summary](https://support.apple.com/en-in/guide/watch/share-activity-apd68a69f5c7/8.0)
- Sharing starts only after the friend accepts; both need an iPhone; cap is 40 friends. — [Apple support](https://support.apple.com/en-in/guide/watch/share-activity-apd68a69f5c7/8.0)
- Presence = a list of friends, tap a name to see that person's stats for today (no group-wide ranking on the list itself). — [Apple Watch User Guide](https://support.apple.com/guide/watch/apd68a69f5c7)
- Per-friend quiet controls inside the friend's detail page: "Mute Notifications", "Hide my Activity", "Remove Friend". — [Apple Watch User Guide](https://support.apple.com/guide/watch/apd68a69f5c7)
- Opt-in competition layer: "Compete" → "Invite [name]", friend must accept; 7 days, 1 point per ring percent, max 600/day, 4,200/week; alerts say whether you are ahead or behind; most points wins. — [Apple Watch User Guide](https://support.apple.com/guide/watch/apd68a69f5c7)
- A user reported sharing working only one way after accept (single forum report, not official). — [Apple Community](https://discussions.apple.com/thread/256285835)

**Locket Widget (tiny circle, no counts)**
- "To keep things friendly, you can only have 20 friends on the app"; framed as best friends and family. — [App Store listing](https://apps.apple.com/us/app/1600525061)
- Presence is ambient: friends' photos appear on the Home Screen widget, refreshed on unlock; a "Best Friend"/single-person widget shows one person only. — [App Store listing](https://apps.apple.com/us/app/1600525061)
- Reactions notify the friend but "aren't counted or tracked"; no like counts, no streaks mentioned; instead a history of sent Lockets and a monthly recap video. Latest version 2.75.0 (late Nov 2026; prior 2.74.0 dated Nov 21). — [App Store listing](https://apps.apple.com/us/app/1600525061)
- Reviewers repeatedly ask for a higher cap; some report caps of 10 or 5 (unverified, possibly older). — [Locket listing reviews, via search](https://apps.apple.com/us/app/1600525061)

**BeReal (daily presence window)**
- Friends-only by default; posts outside the two-minute window carry a "late" label; Wikipedia says the exact upload time is revealed only on long-press. — [Wikipedia: BeReal](https://en.wikipedia.org/wiki/BeReal); [Hwb (Welsh Gov) guide](https://hwb.gov.wales/keeping-safe-online/in-the-know/bereal)
- The late label is criticised as undermining the premise; one reviewer even proposed blurring friends' posts as a penalty. — [Wikipedia: BeReal](https://en.wikipedia.org/wiki/BeReal)

**Quran khatm group apps (closest domain analogue for «جولة»)**
- HaTeam: private or public "Khatm Circles"; invite via "simple invite link"; pages assigned automatically to avoid duplication; members see "who has completed which pages" and how close the group is to finishing; "gentle reminders"; reading history keeps past Khatms and group milestones. No leaderboard mentioned. Version 1.1.6, Oct 17 (year not shown). — [HaTeam App Store](https://apps.apple.com/us/app/hateam/id6756115835)
- Quran Khatmah: fixed circle of 30, one juz each per week. — [App Store](https://apps.apple.com/app/id6775534041) (search-result summary only, not opened)
- Sawab: private sessions for family/friends via invitations; each reader gets a different juz each time. — [App Store](https://apps.apple.com/app/id1009404508); [Arabnet](https://arabnet.me/english/editorials/technology/apps/sawab-innovation-in-the-collective-reading-of-the-quran-) (search-result summaries)
- KhatmApp: each person selects Hizbs and marks them done. — [Product Hunt](https://www.producthunt.com/products/khatmapp) (search-result summary)
- Dhikr (Hack Club student project): claim-a-juz rooms with invitation QR code. — [Hack Club devlog](https://stardance.hackclub.com/projects/31243/devlogs/21002) (search-result summary)

**Strava clubs (group creation & invite modes)**
- Public club = anyone can join; invite-only club = owners/admins invite or approve requests. — [Strava support: Clubs](https://support.strava.com/hc/en-us/articles/216918347-Clubs-on-Strava)
- To invite via Strava, both athletes must follow each other; clubs can also be shared by link/email/text. Feed under "Activities"; members may post depending on club settings; clubs over 50,000 members show no Recent Activity feed. — [Strava support](https://support.strava.com/hc/en-us/articles/216918347-Clubs-on-Strava); [Clubs on the mobile app](https://support.strava.com/en-us/articles/15401837-clubs-on-the-mobile-app)
- Sources conflict on whether clubs can be created in the mobile app (older guide says no, newer article says Groups → Clubs → Create a Club). — [RunTogether guide PDF](https://RUNTOGETHER.CO.UK/media/157645/strava-clubs-guide-runtogether.pdf) vs [Strava mobile article](https://support.strava.com/en-us/articles/15401837-clubs-on-the-mobile-app)

**Habitica parties (round/quest gating)**
- Leader invites party to a quest; it starts when all accept, or the leader presses "Begin" (after which nobody else can join). Community advice: wait 24h for time zones. A GitHub issue reports force-start not triggering after a non-accepting member is removed. — [Habitica Wiki: Quest Queue](https://habitica.fandom.com/wiki/Quest_Queue); [Habitica Wiki: Party Progress Info](https://habitica.fandom.com/wiki/Party_Progress_Info); [GitHub issue via goodfirstissue](https://www.goodfirstissue.org/HabitRPG/habitica/issues/10275) (community wiki; may be out of date)

**Finch (encouragement without competition)**
- "Good Vibes" are sent from the Friends tab: choose hugs, high-fives or thoughts; recipient gets an in-app message and a visit from the sender's pet; free, no currency cost. — [Finch help centre (search summary; page returned 403 on fetch)](https://help.finchcare.com/hc/en-us/articles/37780369483533-Sending-Good-Vibes)
- Premium lets friends set goals together, see progress and send encouragement. — [Slate review, Sep 2026](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html)

**Recovery-community groups**
- I Am Sober (Sober Plus): "Create a group" to track sobriety privately with others. Community is moderated "via automatic and manual methods"; reviews split between "toxic" and "best part". — [I Am Sober App Store](https://apps.apple.com/us/app/i-am-sober-sobriety-counter/id672904239)
- Sober Grid: a "Burning Desire" flag lets a member signal to others they are at immediate risk and need support (older press; current label unconfirmed). — [Trend Hunter](https://www.trendhunter.com/trends/sober-app); [AskJAN](https://askjan.org/products/Sober-Grid.cfm)
- Remojo: accountability partner built into the app (described in a Taiwanese article). — [The News Lens](https://www.thenewslens.com/article/161201) (search-result summary)

### Inferences
- Borrow (presence grid): one row/cell per member with that member's own state for today (Apple's per-friend rings; HaTeam's "who completed which pages"). Show the group's shared goal as one collective fill ("how close the group is"), not per-person rank. Do not sort members by score; keep a stable order (e.g., join order) so the grid never reads as a leaderboard.
- Borrow (size cap): a hard, visible cap stated as intimacy, like Locket's "20 friends", fits «صحبة» better than an open member count. A full circle should say so calmly rather than show an upsell.
- Borrow (invite): Apple/Strava model of person-specific invite that the invitee must accept. Thekra's single-use 7-day invite matches this; show the invite as a card with the inviter's name, the circle name, member count and expiry date, with Accept/Decline of equal weight.
- Borrow (quiet exits): Apple's per-person "Mute Notifications / Hide my Activity / Remove Friend" placed at the bottom of the member detail page, not on the grid. For «صحبة», a member-side "hide my check-in today" and "mute this circle" are the analogues.
- Borrow (reactions): Locket's uncounted reactions and Finch's fixed set of small gestures (hug / high-five / thought). A short fixed palette of encouragements is safer than free text for a sensitive group and avoids "who got most reactions".
- Borrow (round start): Habitica shows the failure mode of waiting for all members to accept; a «جولة» should start on the owner's date and let late members join, not block on unanimity.
- Avoid: Apple's competition layer (points, "ahead/behind" alerts, a winner), BeReal's "late" label with hours (turns presence into public lateness), and per-member counts on the grid.
- Avoid: large public feeds (Strava hides Recent Activity above 50,000 members, which shows feeds don't scale); the I Am Sober community reviews show that open chat in a recovery context needs moderation; a few-person circle with a short-message feed is lower risk.
- Reports to the owner: no reference found that reports per-member compliance to an owner in a respectful way; HaTeam's group-level "how close to finishing" plus history of past rounds is the closest safe pattern (aggregate first, individuals only as present/not-yet).

### Gaps
- Could not open Marco Polo, Retro, Glow, Pillars, Muslim Pro community, Tarteel challenges, Supportiv or 12-step meeting apps in the call budget; no cited findings for them.
- No screenshots were viewable; exact visual layouts (grid vs list, avatar treatments, empty states) of Apple sharing, HaTeam and Locket are not confirmed here.
- No source found on how any app phrases or designs an owner-facing report of member activity.

## 2. Urge/relapse support: SOS placement, first 10 seconds, relapse without shame, privacy cues

### Takeaway
Effective references put the urge entry point where it is reachable in one tap (Wysa: home screen, always visible; Headspace Watch: SOS mode with named states) and open straight into one short, guided action (breathing/grounding/"tap to calm") before anything else. Relapse handling in the respectful products is a neutral log ("Victory or Setback" in Fortify) with a one-tap date reset; privacy is signalled by biometric lock (I Am Sober Plus) and app-switcher hiding (Signal). Several urge apps (QUITTR) use surveillance-style or paywalled urge tools, which is the pattern to avoid.

### Cited Findings
**SOS placement and first seconds**
- Wysa: SOS button on the home screen; marketing calls it always visible; on tap it lists local helplines, encourages calling, then follows up; also offers a personal safety plan and grounding exercises; the safety plan was the most-used SOS resource (over 49% of users in crisis, company-reported); AI can also trigger SOS (82% of crisis incidents detected by AI and confirmed by user, company study of 19,000 users). — [BusinessWire, Apr 2024](https://www.businesswire.com/news/home/20240415230248/en); [Wysa AI self-help page](https://www.wysa.com/ai-self-help); [Wysa blog (search summary; fetched page was an index)](https://blogs.wysa.io/blog/wysa-news/ai-detects-82-of-mental-health-app-users-in-crisis-finds-wysas-global-study-released-on-the-role-of-ai-to-detect-and-manage-distress) (older material: 2024)
- Headspace phone app: SOS sessions sit under Explore → Meditate → scroll to the SOS category ("For times when you really need a break"); sessions are named by situation ("Panicking SOS", "Burned Out SOS", "Work Stress SOS"). — [Headspace help: Where are SOS sessions](https://help.headspace.com/hc/en-us/articles/360011671953-Where-are-SOS-sessions); [Panicking SOS](https://headspace.com/content/meditation/panicking-sos/60)
- Headspace Apple Watch (May 2026): an SOS mode with a tap-to-calm screen listing named states ("Panicking", "Burned Out", "Losing Your Temper"); selecting one surfaces immediate content; free users get a haptic breathing exercise. — [HLTH, 14 May 2026](https://hlth.com/insights/news/headspace-launches-apple-watch-app-leveraging-apple-health-data-for-real-time-mindfulness-interventions); [Headspace announcement](https://www.headspace.com/articles/headspace-unveils-new-apple-watch-experience)
- Calm (official): "Panic SOS", Body Scan, breathing exercises; Breathing Bubble suggested for immediate relief. — [Calm: stress & anxiety](https://www.calm.com/stress-anxiety)
- panic.btn: single-tap rescue launching a guided grounding sequence; breathing (4-7-8, box); haptic-guided breathing when audio isn't practical; developer reports collecting no data. — [App Store](https://apps.apple.com/us/app/panic-btn/id6757411632)
- Third-party "Calm SOS" (not Calm.com): "Tap 'Calm Me Now'… relief in under 60 seconds"; distraction games. — [mwm.ai listing](https://mwm.ai/apps/calm-sos/6751938184)
- QUITTR: Panic Button turns on the front camera so the user sees their own face when an urge hits (archived About page; may be outdated); full access requires subscription; App Store reviews report paid users not getting access. — [archived QUITTR About](https://jurnal.jumanji.workers.dev/web/20190509160520*/https://medium.com/@ddrogan/libertys-https-quittrapp.com/about); [mwm.ai listing](https://mwm.ai/apps/quittr-quit-porn-now/6532588521); [Product Hunt](https://www.producthunt.com/posts/quittr-901d79ed-2790-4c75-ac30-1c65f26946cb)
- Digiless: one-tap SOS Button for grounding; AI coach and urge button behind subscription. — [App Store](https://apps.apple.com/us/app/-/id6748246847) (search summary)
- Fortify: current store page lists no panic button; a separate review claims it lacks real-time urge support while another listing claims an "emergency panic button" — conflicting. — [Fortify App Store](https://apps.apple.com/us/app/fortify-quit-porn-for-good/id1304648824) vs [Canopy review](https://canopy.us/blog/best-nofap-apps/)

**Relapse without shame**
- Fortify: users log a "Victory or Setback" (Sept 2023 update); daily check-ins feed personalised Insights; reviewers describe "no shaming, just calm but direct encouragement"; framing "celebrate progress, not perfection"; it also has points and badges. Latest version 2026.11.07 (Nov 12). — [Fortify App Store](https://apps.apple.com/us/app/fortify-quit-porn-for-good/id1304648824)
- I Am Sober: morning pledge, evening review with notes; "Analyze triggers" by recapping each day; reasons and photos for "why you quit" in a Reasons tab; reviewers say reset is one click to change the start date and that resetting shows a motivational quote and peer experiences (review-reported, not documented). Recent notes: 8.8.6 (Oct 22) "easier streak history management", 8.8.7 (Nov 1) "choose which progress views to see". — [I Am Sober App Store](https://apps.apple.com/us/app/i-am-sober-sobriety-counter/id672904239)
- Repair rather than wipe: Finch shows a repair icon on missed days; Alma allows pausing up to 14 days; Paired gives an auto-refreshing monthly freeze; Runna reschedules missed items instead of resetting. A UCL habit study found missing one day did not materially affect habit formation; the "what the hell" effect is cited for why resets demotivate. — [Mobbin, "Streaks are about losing", 3 Sep 2026](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)

**Privacy cues**
- I Am Sober Plus: lock trackers with Touch ID / Face ID; release 8.8.7 notes clearer password and PIN reset messages. — [I Am Sober App Store](https://apps.apple.com/us/app/i-am-sober-sobriety-counter/id672904239)
- Signal: Android "Screen Security" / iOS "Hide Screen in App Switcher" in Settings → Privacy puts a privacy screen over content in the app switcher; 2026 updates auto-enable on Android when an assistant tries to read the screen and add an iOS "Block Siri AI" control that blocks screenshots and switcher previews. Signal notes this blocks selected capture methods, not all. — [Signal support (403 on fetch; search summary)](https://support.signal.org/hc/en-us/articles/360043469312-Screen-Security); [Android Central](https://www.androidcentral.com/how-enable-screen-security-prevent-signal-previews-showing-your-phones-multitasking-view); [TechJournal, 23 Nov 2026](https://techjournal.org/signal-blocks-ai-screenshots)
- 1Password users filed a bug that iOS app-switcher content was not obscured with "lock immediately" on — showing the cover must be tested separately from the lock. — [1Password Community](https://www.1password.community/1password-at-home-31/bug-report-app-content-not-obscured-in-ios-app-switcher-when-lock-immediately-is-enabled-23323)
- Discreet icons exist in vault apps (KeepLock disguises as Calculator/Weather/News); found no recovery app documenting this. — [KeepLock App Store](https://apps.apple.com/us/app/id1629570680)

### Inferences
- Borrow (placement): Wysa-style persistent entry on the private space's home, one tap, same position every visit; Headspace Watch shows the next step can be a short list of named states that each open one action, so the first screen asks at most one tap-choice.
- Borrow (first 10 seconds): open directly into one guided act (panic.btn grounding, Calm Breathing Bubble, haptic breathing) full-screen, with a single visible "next" and an always-visible quiet exit. Haptic pacing (panic.btn, Headspace free tier) works when the user cannot play audio.
- Borrow (support after the act): Wysa's sequence — immediate act, then the person's own prepared plan (most-used resource), then optional human contact — maps to «لحظة مجاهدة»: act now → the person's own trigger notes/strengthening text → (optionally) reach out.
- Borrow (relapse): a neutral two-option log like Fortify's "Victory or Setback" with private notes; keep history visible ("streak history management") rather than wiping it; prefer repair marks (Finch hammer) or pause (Alma) over a count reset to zero. Thekra's "mend it" steps fit after a "setback" entry.
- Borrow (privacy): biometric lock on entering the private space (I Am Sober), plus a separate app-switcher cover (Signal), tested independently (1Password bug). Show a small lock cue in the space's header so the person knows it is sealed.
- Avoid: QUITTR's front-camera "see yourself" panic screen (surveillance/shame feel, and the source is an old self-description), paywalled urge buttons (Digiless, QUITTR), points/badges attached to a setback log (Fortify), and auto-triggered crisis flows driven by AI text scanning (Wysa) — inappropriate for an always-encrypted space where the server should not read content.
- Avoid placing the urge entry deep in a content library (Headspace phone: Explore → Meditate → scroll), which is fine for meditation but too slow for an urge.

### Gaps
- Could not verify Brainbuddy, Clearful, Remojo (no SOS found), Reframe (no privacy info found), Woebot, or Calm's in-app SOS screen layout.
- No source describes exactly what I Am Sober shows on reset; only reviews.
- No recovery app found that documents a discreet/alternate app icon.
- No screenshots viewed; urge-button sizes, colours and positions are not confirmed beyond "home screen"/"always visible".

## 3. What reads as manipulative, gamified or templated, and what respectful products do instead

### Takeaway
Streaks run on loss aversion and guilt (Mobbin's 859-design study; critiques of Duolingo); counts, competitions and countdowns are the manipulative layer. Respectful products remove counts (Locket), give pauses/repairs (Alma, Finch, Paired, Runna), keep circles small, and offer free, fixed-form encouragement (Finch Good Vibes).

### Cited Findings
- Streaks almost always count consecutive days; four drivers identified: hope, pattern completion (Apple rings, GitHub graphs make a missed day feel like an error), anthropomorphism, and fear (urgent copy, countdown timers, late-night notifications). — [Mobbin, Sep 2026](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)
- Duolingo numbers in the same study: "Commit to my goal" button → 10,000 more daily opens; one-lesson bar → over 40% more users kept a 7-day streak; two freezes instead of one → 200,000 more daily returners; shared friend streak → 22% more likely to finish the daily lesson. — [Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)
- External rewards can reduce intrinsic interest once removed (Lepper, Greene & Nisbett 1973, cited). — [Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs)
- Duolingo's guilt notifications and streak mechanics are catalogued as dark nudges (gamification, compulsion, herding) in a 2022 qualitative study and by Deceptive Patterns (which frames examples as illustrations, not findings of fact). — [arXiv 2203.16175](https://arxiv.org/pdf/2203.16175.pdf); [Deceptive Patterns: Duolingo](https://www.deceptive.design/brands/duolingo); [Deceptive Patterns: paid streak repair](https://deceptive.design/articles/when-a-user-uses-duolingo-on-a-series-of-consecutive-days-this-is-called-a-streak-if-users-miss-a-day-they-can-pay-to-repair-it)
- "Streak creep": guilt weaponised once the streak stops compelling. — [The Decision Lab](https://thedecisionlab.com/insights/consumer-insights/streak-creep-the-perils-of-too-much-gamification)
- Locket advertises no like counts and untracked reactions. — [Locket App Store](https://apps.apple.com/us/app/1600525061)
- Apple's competition shows a winner and ahead/behind alerts (example of the competitive layer). — [Apple Watch User Guide](https://support.apple.com/guide/watch/apd68a69f5c7)

### Inferences
- For «صحبة»: no streak counters, no flame icons, no rank order, no "ahead/behind", no countdown to round end in red; show the round as a calm shared fill and members as present / not-yet without times or "late" labels.
- For the private space: no day-count hero number that resets to zero; use history with repair/pause marks; no badges or points for not slipping; no notifications that reference the sin or use loss framing (also a privacy issue on the lock screen).
- Paid repair (Duolingo per Deceptive Patterns) and paid urge buttons (QUITTR/Digiless) are the clearest "avoid" items: help in a weak moment must never be gated.
- Confetti: no source in this budget specifically studied confetti; treat it as part of the reward layer above (inference only).

### Gaps
- No primary source found specifically on confetti/celebration animations in sensitive apps.
- Mobbin article's per-app examples (Finch hammer, Alma 14-day pause) were not cross-checked in each app's own documentation.
- No Arabic/RTL reference products examined for presence grids; HaTeam listing gave no screenshot captions.
