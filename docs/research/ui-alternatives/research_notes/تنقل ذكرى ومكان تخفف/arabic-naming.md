# Arabic naming: the private sin-abstinence program, the public sin list, and the app's tabs

Scope and method (2026-12-10). Read first: `side-session-notes/.../wording-review.md`, `ia-map.md`, and the repo's
`packages/practice-core/src/nav-map.ts` and `docs/plan/labels-to-decide.md`. Classical texts were read on Aljam3
(page numbers are the digitized file's, not the printed edition). Hadith grades come only from the pages or
search summaries named next to them. Qur'an verses are cited by sura:aya with a quran.com link; their wording was
typed from the mushaf, not fetched in this session. Hadith numbers marked «(not opened)» are the standard numbering
(Bukhari/Muslim per Fuad Abd al-Baqi, Sunan per sunnah.com) and their pages were not opened in this session; the
report writer should open each link before quoting it to the owner.

Internal constraints that any name must respect (from the repo, not from outside sources):
- Owner ban: never «ترك معصية» / «ترك المعصية» / «أترك معصية» as a label, and never «من معصية»; the door is «تخفَّف من ذنب» (owner round 8, Q8). The program must "never name the sin in menus or notifications". — `packages/practice-core/src/nav-map.ts` lines 308–313
- Labels already taken in Thekra that a new name must not collide with: «عاداتي», «محاسبتي» (self-review tab), «سجلّي», «رحلتي» (a tab inside the program), «لحظة مجاهدة» (urge button), «تذكرة من ذكرى» (the covered program row on «اليوم»), «العودة بعد انقطاع» (habit tab), «صحبة», and the More group title «ما يعينك على الثبات» (S04342); «وسائل الثبات» is on the table as a rename of «استراتيجيات العادات». «التزاماتي» is on the avoid list. — `ia-map.md`, `wording-review.md`, `nav-map.ts`
- «رجوع» is already used in Thekra as a button label (Back), e.g. «أرشِفها / احذفها» + «رجوع». — `docs/plan/labels-to-decide.md` line 104
- A covered program row already reads «مغطّى لخصوصيتك…» / app «تخفّف · مغطّى». — `docs/plan/labels-to-decide.md` line 105

## 1. Ranked candidate names for the private program (tab label of about 8 characters)

### Takeaway
The best tab names describe the user's resolve, not the sin: **«عزيمتي»** (or «عزيمة»), **«استقامة»** and **«إنابة»**
are Qur'anic, hopeful, short and reveal nothing over the shoulder. «مجاهدة» keeps continuity with «لحظة مجاهدة» but
hints at a struggle. «توبة» is the most precise word but also the most revealing. «رجوع», «ترك», «خلوة», «مراقبة»,
«محاسبة», «طهارة», «عفاف» and «جهاد النفس» should be dropped for the reasons given per row.

### Cited Findings

Ranking criteria, in order: (a) what an onlooker infers; (b) fits what the program does (leave one chosen sin, daily
support, urge button); (c) dignity and hope, no shame; (d) tab fit (≤ ~8 letters, a noun, like the other tabs);
(e) no collision with an existing Thekra label. Letter counts ignore diacritics.

**1. «عزيمة» / «عزيمتي» (root ع ز م; 5 / 6 letters)**
- Meaning: firm resolve; in Ibn al-Qayyim's order of stations, «العزم» comes right after «اليقظة», defined as «العقد الجازم على الشيء», and "the stronger the awakening, the stronger the resolve". — [نضرة النعيم 1/28, citing مدارج السالكين 1/138–139 (بتصرف)](https://aljam3.com/ar/1964/5060/28)
- Qur'an: «فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ» — [آل عمران 3:159](https://quran.com/3/159); «وَإِن تَصْبِرُوا وَتَتَّقُوا فَإِنَّ ذَٰلِكَ مِنْ عَزْمِ الْأُمُورِ» — [آل عمران 3:186](https://quran.com/3/186) (also quoted in [الأخلاق في الإسلام، ص 193](https://aljam3.com/ar/38103/71074/193)); about Adam after the tree: «فَنَسِيَ وَلَمْ نَجِدْ لَهُ عَزْمًا» — [طه 20:115](https://quran.com/20/115).
- Connotation: hopeful, active, no shame; says "I have decided", not "I have a sin".
- Onlooker: reads like a goals/willpower feature. Safe in front of family.
- Tab fit: a noun like «عاداتي»; «عزيمتي» matches the house «-ي» pattern.
- Risks: generic; a user may not guess what is inside until onboarding explains it. No collision found in Thekra labels.

**2. «استقامة» (root ق و م; 7 letters)**
- Qur'an: «إِنَّ الَّذِينَ قَالُوا رَبُّنَا اللَّهُ ثُمَّ اسْتَقَامُوا» — [فصلت 41:30](https://quran.com/41/30); «فَاسْتَقِمْ كَمَا أُمِرْتَ وَمَن تَابَ مَعَكَ» — [هود 11:112](https://quran.com/11/112) (joins استقامة with توبة).
- Hadith: «قل آمنت بالله، ثم استقم» — [صحيح مسلم 38](https://sunnah.com/muslim:38) (not opened).
- Connotation: dignified, steady, general uprightness; no hint of a specific sin.
- Onlooker: general piety; safe.
- Risks: broad — could read as "the whole religion" rather than one program; in some dialects «استقام» means "became religious", which can sound like a label on the person. 7 letters is at the upper edge.

**3. «إنابة» (root ن و ب; 5 letters)**
- Qur'an: «وَأَنِيبُوا إِلَىٰ رَبِّكُمْ وَأَسْلِمُوا لَهُ» — [الزمر 39:54](https://quran.com/39/54); «وَجَاءَ بِقَلْبٍ مُّنِيبٍ» — [ق 50:33](https://quran.com/50/33).
- Ibn al-Qayyim, «منزلة الإنابة», quoting al-Harawi: the return to God "holds as fidelity" through three things, the first «بالخلاص من لذة الذنب»; he then asks which is higher, one who still finds the pleasure of the sin «فهو يجاهدها لله ويتركها من خوفه ومحبته» or one in whom that pleasure has died. This passage describes the program's user exactly. — [مدارج السالكين (ط. الصميعي)، ص 1125 من الملف](https://aljam3.com/ar/10949/26761/1125); chapter list: [ص 4219](https://aljam3.com/ar/10949/26761/4219)
- Connotation: turning back to God, hopeful, less exposing than «توبة».
- Onlooker: a religious word; most people will not infer a specific sin.
- Risks: less familiar to younger users; sounds like scholarly or Sufi register; «نوبة» (fit, shift) is a near-homograph at small sizes.

**4. «مجاهدة» (root ج ه د; 6 letters)**
- Qur'an: «وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا» — [العنكبوت 29:69](https://quran.com/29/69).
- Hadith: «المجاهد من جاهد نفسه» — Tirmidhi 1621 (Fadala b. Ubayd); Dorar lists al-Albani: صحيح (صحيح الترمذي), al-Wadi'i: صحيح, al-Arna'ut on Ibn Hibban: إسناده صحيح; a longer wording graded حسن by Ibn Hajar in هداية الرواة. — [الدرر السنية (search summary of entries)](https://dorar.net/h/yAZ2Ld7l)
- Al-Ghazali's six stations of «المرابطة»: المشارطة، المراقبة، المحاسبة، المعاقبة، المجاهدة، المعاتبة — [إحياء علوم الدين، كتاب المراقبة والمحاسبة، ص 1768](https://aljam3.com/ar/10943/26721/1768); the same list summarised in [الاستثمار في الاقتصاد الإسلامي، ص 150](https://aljam3.com/ar/59010/99284/150); a shorter version (المشارطة «بترك المعاصي»، ثم المراقبة، ثم المحاسبة، ثم المعاتبة والمعاقبة) in [البركوي، الطريقة المحمدية، ص 338](https://aljam3.com/ar/10891/26605/338).
- Connotation: effort, honour; continuity with «لحظة مجاهدة».
- Onlooker: implies "struggling against something" — the next question is "what?". Medium exposure.
- Risks: the root ج ه د on a lock-screen-visible label can be misread outside Arabic contexts (inference, see section 4). Using it for both the tab and the urge button blurs which is which.

**5. «صبر» (root ص ب ر; 3 letters)**
- Three kinds of patience, one of them «صبر عن المعصية»; attributed to Ali b. Abi Talib with the ranking 300/600/900 degrees. — [الدر الفريد للمستعصمي 4/110](https://aljam3.com/ar/651/992/110) (attribution as printed there; no chain given). The tripartite division «صبر على الطاعة، وصبر عن المعصية، وصبر على المقدور» — [خطب محمد حسان 4/126](https://aljam3.com/ar/52809/92162/126).
- Qur'an: «إِنَّمَا يُوَفَّى الصَّابِرُونَ أَجْرَهُم بِغَيْرِ حِسَابٍ» — [الزمر 39:10](https://quran.com/39/10).
- Hadith: «ومن يتصبر يصبره الله» — [البخاري 1469](https://sunnah.com/bukhari:1469), [مسلم 1053](https://sunnah.com/muslim:1053) (not opened).
- Onlooker: reads as coping with hardship or grief — very discreet.
- Risks: misleads the user too (sounds like a grief/affliction space); 3 letters is short but clear.

**6. «توبة» / «توبتي» (root ت و ب; 4 / 5 letters)**
- Qur'an: «وَتُوبُوا إِلَى اللَّهِ جَمِيعًا أَيُّهَ الْمُؤْمِنُونَ لَعَلَّكُمْ تُفْلِحُونَ» — [النور 24:31](https://quran.com/24/31); «تُوبُوا إِلَى اللَّهِ تَوْبَةً نَّصُوحًا» — [التحريم 66:8](https://quran.com/66/8).
- Hadith: «كل ابن آدم خطاء، وخير الخطائين التوابون» — Tirmidhi 2499, Ahmad 13049, Ibn Majah 4251; al-Albani: حسن (صحيح الترمذي 2499); Tirmidhi called it غريب; Ibn al-Qattan: صحيح. — [Dorar sharh entry](https://dorar.net/hadith/sharh/118572), [HadeethEnc 5344](https://hadeethenc.com/ar/browse/hadith/5344)
- Connotation: exact, hopeful, honoured in the Qur'an.
- Onlooker: "this person is repenting from something" — moderate exposure, though repentance is ordinary for any Muslim.
- Risks: a "repentance" tab that a user keeps for months can feel like a standing confession; collides in meaning with the reserved relapse topic.

**7. «يقظة» (root ي ق ظ; 4 letters)**
- Ibn al-Qayyim: «فأول مراتب هذا النائم: اليقظة والانتباه من النوم» — the first station. — [مدارج السالكين (ط. الصميعي)، ص 460](https://aljam3.com/ar/10949/26761/460)
- Onlooker: reads like a sleep/alarm or mindfulness feature; very discreet.
- Risks: describes the start of the path, not a daily abstinence program; likely confused with prayer-time alarms (Fajr).

**8. «ثبات» (root ث ب ت; 4 letters)**
- Qur'an: «يُثَبِّتُ اللَّهُ الَّذِينَ آمَنُوا بِالْقَوْلِ الثَّابِتِ» — [إبراهيم 14:27](https://quran.com/14/27).
- Onlooker: safe, hopeful.
- Risks: direct collision — the More group is now «ما يعينك على الثبات» and «وسائل الثبات» is proposed for strategies (`wording-review.md`). Use only if those are renamed.

**9. «تخفَّف» (keep the current name; root خ ف ف; 4 letters)**
- Qur'an: «يُرِيدُ اللَّهُ أَن يُخَفِّفَ عَنكُمْ ۚ وَخُلِقَ الْإِنسَانُ ضَعِيفًا» — [النساء 4:28](https://quran.com/4/28).
- Onlooker: reads like dieting, decluttering or minimalism — discreet.
- Risks: it is an imperative verb, while every other tab is a noun; and the same word names the public list, which is the problem this note is solving. Keeping it for the program means renaming the door, which reverses an explicit owner decision (round 8, Q8).

**10. «مساري» (neutral, non-religious; 5 letters)**
- No scriptural source; a plain product word. Maximum discretion: nothing religious or moral is visible.
- Risks: says nothing; close to «رحلتي» (already a tab inside the program).

**11. «سِتر» (root س ت ر; 3 letters)** — better used for the privacy layer than as the program's name.
- Hadith: «إن الله عز وجل حليم حيي ستير يحب الحياء والستر» — Abu Dawud 4012 (al-Albani: صحيح، صحيح أبي داود 4011; a commentary notes the chain of 4012 is munqati' and is joined by 4013). — [surahquran (Abu Dawud 4012)](https://surahquran.com/Hadith-25336.html), [hadithprophet commentary](https://hadithprophet.com/hadith-3497.html). «ومن ستر مسلمًا ستره الله في الدنيا والآخرة» — [مسلم 2699](https://sunnah.com/muslim:2699) (not opened). «كل أمتي معافى إلا المجاهرين» — [البخاري 6069](https://sunnah.com/bukhari:6069), [مسلم 2990](https://sunnah.com/muslim:2990) (not opened).
- Onlooker: "a hidden thing" invites curiosity, like a vault icon.
- Risks: as a tab, it announces that something is hidden. As the wording of the cover/lock («مستور» / «مغطّى لخصوصيتك») it is apt.

**12. «عهد» / «ميثاق» (3 / 5 letters)**
- Qur'an: «وَأَوْفُوا بِعَهْدِ اللَّهِ إِذَا عَاهَدتُّمْ» — [النحل 16:91](https://quran.com/16/91).
- Risks: a vow framing makes any lapse a broken oath, which pushes toward guilt (the reserved relapse topic); «ميثاق» is legal and heavy; Thekra already avoids «التزاماتي» and retired a «pledges» route (`ia-map.md`, dead routes).

**Not recommended (with the reason):**
- «رجوع» — collides with the Back button label used across Thekra (`labels-to-decide.md` l.104) and the habit tab «العودة بعد انقطاع».
- «ترك» — owner ban on «ترك معصية» (`nav-map.ts` l.312); bare «ترك» as a tab is meaningless.
- «جهاد النفس» — 10 characters with the space, too long for a tab; carries the word «جهاد» in full on a visible label.
- «تزكية» — Qur'anic («قَدْ أَفْلَحَ مَن زَكَّاهَا» — [الشمس 91:9](https://quran.com/91/9)) but in modern use «تزكية» commonly means an endorsement or recommendation (of a candidate), and the Qur'an forbids self-praise in the same root: «فَلَا تُزَكُّوا أَنفُسَكُمْ» — [النجم 53:32](https://quran.com/53/32). A tab saying "my purification" can read as self-praise.
- «ورع» — the hadith of wara' is about doubtful matters, «دع ما يريبك إلى ما لا يريبك» — [الترمذي 2518](https://sunnah.com/tirmidhi:2518) (not opened); the program is about a clear sin, so the word overstates and mislabels it.
- «مراقبة» — classical meaning is awareness of God's watch («أن تعبد الله كأنك تراه»; quoted under «الفصل الثاني في المراقبة» in [قناطر الخيرات، ص 453](https://aljam3.com/ar/38814/71889/453)), but the modern UI sense is surveillance/monitoring.
- «محاسبة» — already the «محاسبتي» tab; also means accounting.
- «طهارة» — in everyday and fiqh use it means ritual purity (wudu, ghusl); misleading. «نقاء» — reads like a cosmetics or water brand.
- «خلوة» — in fiqh usage «الخلوة» commonly refers to being alone with a non-mahram (and, in marriage law, «الخلوة الشرعية»); in Sufi usage, a retreat. Both readings are wrong and the first is embarrassing over a shoulder.
- «عفاف» / «عفّة» — Qur'anic usage ties it to chastity before marriage: «وَلْيَسْتَعْفِفِ الَّذِينَ لَا يَجِدُونَ نِكَاحًا» — [النور 24:33](https://quran.com/24/33). As a label it would reveal the likely category of the sin.
- «أوبة» — correct and Qur'anic in root («إِنَّ إِلَيْنَا إِيَابَهُمْ» — [الغاشية 88:25](https://quran.com/88/25); «نِعْمَ الْعَبْدُ ۖ إِنَّهُ أَوَّابٌ» — [ص 38:30](https://quran.com/38/30)) but rare in modern prose; most readers will not recognise it as a word, which breaks the plain-Arabic rule.

### Inferences
- Names of a *state of resolve* (عزيمة، استقامة، إنابة) beat names of the *act* (ترك، توبة) or of the *struggle* (مجاهدة، جهاد النفس) on every criterion except precision. The program's inside screens can still say «توبة» and «مجاهدة» where the content calls for them.
- A good split: tab «عزيمتي» (or «إنابة»); urge button stays «لحظة مجاهدة»; the lock wording uses «مستور/مغطّى»; the public door keeps «تخفَّف من ذنب». Each word then has one job.
- If the owner wants the closest classical match to "leaving a sin you still desire", Ibn al-Qayyim's «منزلة الإنابة» passage is the textual anchor; if he wants the plainest modern word, «عزيمة».

### Gaps
- I did not verify a grade for «اللهم إني أسألك الثبات في الأمر والعزيمة على الرشد» (Nasa'i/Tirmidhi, Shaddad b. Aws); do not use it until Dorar is checked.
- I did not locate Ibn al-Qayyim's wording on «التوبة» as the first and last station in this session; do not quote it until it is opened in مدارج السالكين.
- No user testing of how Arabic-speaking family members actually read these labels; the onlooker column is reasoned, not measured.

## 2. Classical usage of the terms (Ibn al-Qayyim, al-Ghazali)

### Takeaway
The classical vocabulary is a sequence, not synonyms: al-Ghazali's «المرابطة» runs المشارطة → المراقبة → المحاسبة →
المعاقبة → المجاهدة → المعاتبة, and Ibn al-Qayyim's stations open with «اليقظة» then «العزم», with «الإنابة» and
«التوبة» as stations along the way. Thekra already uses «محاسبة» and «مجاهدة» from this sequence; «عزم» and «إنابة»
are the unused stations that fit the program.

### Cited Findings
- Al-Ghazali, إحياء علوم الدين, «كتاب المراقبة والمحاسبة»: the self is set terms each morning («فليشترط على نفسه…») organ by organ, especially tongue and stomach, then reckoned with at day's end "as a merchant does with his partner". — [إحياء، ص 1768](https://aljam3.com/ar/10943/26721/1768), [ص 1779](https://aljam3.com/ar/10943/26721/1779)
- The six-stage order (المشارطة، المراقبة، المحاسبة، المعاقبة، المجاهدة، المعاتبة) as a summary of the Ihya. — [الاستثمار في الاقتصاد الإسلامي، ص 150](https://aljam3.com/ar/59010/99284/150)
- A Maliki gloss citing the Ihya: «لا بد من المشارطة أولاً ثم المراقبة ثم المحاسبة ثم المعاتبة إن عصت أو قصرت», and that the best time for reckoning is at bedtime. — [حاشية ابن حمدون، ص 688](https://aljam3.com/ar/34381/64995/688)
- Al-Birgivi's five-step «المرابطة», with المشارطة defined as «بترك المعاصي، وترتيب الوظائف والأوراد في كل يوم وليلة». — [الطريقة المحمدية، ص 338](https://aljam3.com/ar/10891/26605/338)
- Ibn al-Qayyim: «اليقظة» is the first rank of the sleeper woken by the caller to «حي على الفلاح». — [مدارج السالكين، ص 460](https://aljam3.com/ar/10949/26761/460)
- Ibn al-Qayyim (as summarised in نضرة النعيم): from اليقظة one moves to «منزلة العزم» («العقد الجازم على الشيء»); resolve follows awakening, readiness follows resolve. — [نضرة النعيم 1/28 ← مدارج 1/138–139](https://aljam3.com/ar/1964/5060/28)
- Ibn al-Qayyim, «منزلة الإنابة»: sections on «الرجوع إليه إصلاحًا / وفاءً / حالًا»; the "fidelity" kind requires «الخلاص من لذة الذنب»; he contrasts the one who still feels the sin's pleasure «فهو يجاهدها لله ويتركها» with one in whom it has died. — [مدارج، ص 1125](https://aljam3.com/ar/10949/26761/1125), [ص 1135](https://aljam3.com/ar/10949/26761/1135), [فهرس ص 4219](https://aljam3.com/ar/10949/26761/4219)
- «الصبر مع القدرة جهاد… الصبر عن المحرمات أفضل من الصبر على المصائب… ترك المحرمات مع القدرة عليها وطلب النفس لها أفضل من تركها بدون ذلك». — [الأخلاق في الإسلام، ص 193](https://aljam3.com/ar/38103/71074/193) (a modern book; it does not name its source for this passage, though the wording resembles Ibn Taymiyya/Ibn al-Qayyim)
- «الكيس من دان نفسه وعمل لما بعد الموت» (Tirmidhi 2459): Tirmidhi called it حسن; al-Albani and Ahmad Shakir graded it ضعيف; one source puts the weakness on a narrator it calls weak and confused (مختلط), the narrator's name in that summary was garbled, so check the chain on Dorar. — [search summary of hadithprophet / islamtics](https://islamtics.com/hadith/tirmidhi/2459/). Do not use it in copy as a Prophetic saying without noting the weakness.

### Inferences
- Thekra's existing structure already mirrors al-Ghazali: «نية اليوم» ≈ المشارطة, «محاسبة المساء» ≈ المحاسبة, «لحظة مجاهدة» ≈ المجاهدة. Naming the program after «العزم» (Ibn al-Qayyim's second station) fits this lineage without reusing a word already on screen.
- «المعاقبة / المعاتبة» stages should not be turned into product features (they push toward self-punishment, and the despair/relapse topic is reserved).

### Gaps
- I did not open al-Ghazali's «كتاب التوبة» or «كتاب رياضة النفس» in this session; their exact definitions of التوبة and المجاهدة are not quoted here.
- Aljam3 page numbers are digitized-file pages; printed volume/page for the Sumay'i edition of مدارج was not checked.

## 3. How Arabic apps label tabs (verb vs noun, length, article, pronoun suffix)

### Takeaway
The evidence found is thin but consistent: Apple's Arabic tabs are short nouns, mostly with «ال» («الصور»،
«الألبومات»، «البحث»، «المجموعات»), with a pronoun form where the content is personal («لك»، «صحتي»). No verbs were
found as tab labels. Thekra's «الرئيسية · عاداتي · المزيد» already follows this; a new tab should be a noun of one
word, with «-ي» only if it is the user's own space.

### Cited Findings
- Apple Photos (Arabic iPhone guide): «تستطيع تصفح الصور والألبومات والذكريات والمزيد باستخدام علامات تبويب الصور ولك والألبومات والبحث». — [Apple Support ar-eg, iOS 12 guide](https://support.apple.com/ar-eg/guide/iphone/iph3d267610/12.0/ios/12.0)
- A newer Apple Arabic article uses a «المجموعات» tab in Photos: «افتح تطبيق "الصور"، ثم اضغط على "المجموعات"». — [Apple Support ar-jo 127875](https://support.apple.com/ar-jo/127875)
- Apple's Arabic iPhone guide sidebar uses nouns with the article («البدء»، «الأساسيات»، «التطبيقات») and one possessive, «صحتي» (Arabic name of the Health app). — [Apple Support ar-ae iPhone guide](https://support.apple.com/ar-ae/guide/iphone/iph4c609a5cd)
- Apple's Arabic App Store page refers to the «اليوم» and «الألعاب» and «التطبيقات» tabs. — [apple.com/qa-ar/app-store](https://www.apple.com/qa-ar/app-store)
- English UI style guides start *button* labels with a verb (Splunk: "Start button labels with a verb"). This is for buttons, not tabs. — [Splunk style guide](https://help.splunk.com/en/splunk-style-guide/ui-text-guidelines/button-labels)
- Thekra's own tabs and sub-tabs use the «-ي» possessive for personal spaces («عاداتي»، «محاسبتي»، «سجلّي»، «رحلتي») and articled nouns for shared ones («الرئيسية»، «المزيد»). — `ia-map.md`

### Inferences
- Verb tab labels («تخفَّف»، «اقرأ») break the pattern of every tab found; a verb belongs on a button («ابدأ»، «تخفَّف من هذه المعصية»).
- The «-ي» suffix is right for the private program (it is the user's own space, like «صحتي»), and it also signals "personal" to an onlooker without saying what. Without «-ي» («عزيمة»، «إنابة») the label reads as a topic, which is slightly more discreet.
- Tab-label sets for the whole app (3–5 tabs), all nouns, each ≤ 7 letters:
  - A (smallest change, program gets a tab): «الرئيسية · عاداتي · عزيمتي · المزيد».
  - B (adds the reading lists the app lacks today; they are reachable only from the home doors, `ia-map.md`): «الرئيسية · الأبواب · عاداتي · عزيمتي · المزيد». «الأبواب» matches the existing «أبواب الخير» home block; alternative «المكتبة» if saved items move there.
  - C (program stays inside «عاداتي», no new tab; most discreet): «الرئيسية · الأبواب · عاداتي · المزيد», with the program reached from «اليوم» and the header «لحظة مجاهدة» button as today.
  - D (variant of A/B): the program tab is opt-in, shown only after the user starts a program and switches it on; otherwise the bar is set C. This keeps a religious-moral label off the screen for users who never start a program.
  - Avoid «اليوم» as a bottom tab while «عاداتي › اليوم» exists (two «اليوم» in two levels).

### Gaps
- I could not find, via search, the current bottom-tab labels of Thmanyah, Al Jazeera, Absher or Careem; their App Store pages do not list tabs in text, and articles about them do not describe the navigation. A hands-on look at each installed app is needed.
- Apple Music and Health Arabic tab names («الاستماع الآن»، «الملخص»…) were not confirmed from an Arabic Apple page in this session.
- No Arabic UX-writing guide (e.g. from Saudi DGA) on verb vs noun for tabs was found.

## 4. Which names are safe if a family member sees the screen

### Takeaway
Safe: «عزيمة/عزيمتي»، «استقامة»، «إنابة»، «صبر»، «يقظة»، «مساري» (and «تخفَّف» by itself). Medium: «مجاهدة»،
«توبة». Unsafe or embarrassing: «عفاف»، «طهارة»، «خلوة»، «سِتر» (as a tab), «ترك»، «جهاد النفس». The rule underneath:
an onlooker should be able to guess the *kind of feature* (goals, a religious practice) but not that the user has a
specific sin.

### Cited Findings
- Thekra's own rule: the program "never names the sin in menus or notifications". — `nav-map.ts` l.313
- Prior research for this project found urge apps that hide their identity (KeepLock disguises as Calculator/Weather/News) but no recovery app documenting a discreet icon. — `research_notes/مراجع تصميم شاشات ذكرى/groups-and-private-help.md` l.95, citing [KeepLock App Store](https://apps.apple.com/us/app/id1629570680)
- The sitr hadiths support privacy as a value, and «كل أمتي معافى إلا المجاهرين» treats disclosure of one's own sin as a fault — [البخاري 6069](https://sunnah.com/bukhari:6069) (not opened). A label that hints at a sin works against this.
- «وَلْيَسْتَعْفِفِ الَّذِينَ لَا يَجِدُونَ نِكَاحًا» ties «العفّة» to sexual matters — [النور 24:33](https://quran.com/24/33).

### Inferences
- Three levels of exposure:
  - Level 0, no religious or moral hint: «مساري».
  - Level 1, a virtue that anyone may pursue (no hint of a sin): «عزيمتي»، «استقامة»، «صبر»، «يقظة»، «إنابة».
  - Level 2, implies an inner struggle or a repentance: «مجاهدة»، «توبة».
  - Level 3, implies a category of sin or a hidden thing: «عفاف»، «طهارة»، «خلوة»، «سِتر».
- Level 1 is the target for a visible tab: dignified and true, but not revealing.
- «جهاد/مجاهدة» on a visible label may draw unwanted attention from non-Arabic speakers who know only the political sense of the root (e.g. at a border phone check). This is a reasoned risk; I found no source measuring it.
- Shoulder-surfing also covers the screen behind the tab: keep the program's first screen behind the existing privacy code / cover («مغطّى لخصوصيتك»), whatever the tab is called.

### Gaps
- No published study of how Arabic-speaking families read religious-app labels; this ranking should be checked with 3–5 real users (the owner's preference is hands-on testing).

## 5. Names for the public sin list (so the two stop sharing a name)

### Takeaway
The owner has already fixed the door as «تخفَّف من ذنب» (round 8, Q8), so the cheaper move is to rename the private
program and leave the door alone. If the door must change instead, the best parallels to «الطاعات» are «الذنوب»
(short noun, same pattern) or a Qur'anic verb title «اجتنب».

### Cited Findings
- Door decision and bans: «تخفَّف من ذنب» everywhere; never «من معصية»; never «ترك معصية». — `nav-map.ts` l.308–313
- Home doors today: «الطاعات · تخفَّف من ذنب · شعب الإيمان». — `ia-map.md`
- Qur'anic root for «اجتنب»: «إِن تَجْتَنِبُوا كَبَائِرَ مَا تُنْهَوْنَ عَنْهُ نُكَفِّرْ عَنكُمْ سَيِّئَاتِكُمْ» — [النساء 4:31](https://quran.com/4/31); «الَّذِينَ يَجْتَنِبُونَ كَبَائِرَ الْإِثْمِ وَالْفَوَاحِشَ إِلَّا اللَّمَمَ» — [النجم 53:32](https://quran.com/53/32).
- Hadith anchor for a "disease and cure" framing: «حُفَّت الجنة بالمكاره، وحُفَّت النار بالشهوات» — [مسلم 2822](https://sunnah.com/muslim:2822) (not opened).

### Inferences
Candidates for the public list, if it is the one renamed:
- «الذنوب» — plain, parallels «الطاعات»; for a public reading list it is honest and not personal (it is a topic, not a confession). Card subtitle can carry «وعلاجها».
- «الذنوب وعلاجها» — clearer about the remedy half; too long for a tab, fine for a home door.
- «اجتنب» — Qur'anic, active, short; but a verb where the sibling doors are nouns.
- «آفات وعلاجها» — softer than «الذنوب» but «آفات» also means pests/blights in modern use.
- Keep «تخفَّف من ذنب» (recommended) and rename the program to one of section 1's top three; the program's inner sub-title can then say «تخفَّف من ذنبٍ اخترته» if continuity is wanted, without the tab carrying it.

### Gaps
- I did not verify the exact title and edition of Ibn al-Qayyim's «الداء والدواء» (الجواب الكافي) in this session, so «داءٌ ودواء» is not proposed with a citation.
