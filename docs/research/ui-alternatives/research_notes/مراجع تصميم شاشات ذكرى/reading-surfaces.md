# Reading surfaces: verse/hadith card, topic pages, index pages, search (reference products, Dec 2026)

Method: pages were opened on 2026-12-03. Most were opened in a real browser at a 375x812 mobile viewport, and computed styles were read through `getComputedStyle`. Static CSS was fetched with curl for HadeethEnc and Quran.com. Sunnah.com, Dorar.net and Thmanyah block plain curl (Cloudflare or Vercel checkpoint), so they were read only in the browser. "Measured" means the value came from computed CSS. "Estimated" means I judged it from a screenshot.

## 1. How Quran.com, Sunnah.com, Dorar, HadeethEnc, Usul, Tarteel and Muslim Pro present one text with its reference, grade and commentary

### Takeaway
The strongest pattern is HadeethEnc's. The text sits in its own card, a row of grade chips (grade / takhrij / source) closes that card, and then come separate titled sections: "المعنى الإجمالي", then "من فوائد الحديث" as a numbered list, then a collapsed references section with a count. Quran.com adds a row of study tabs (تفاسير / فوائد / تدبرات / الإجابات / الحديث) and labels opinion content explicitly. Across the classical-text sites, the Arabic body sits at 17–25px with a line-height of about 1.8–1.95 on mobile.

### Cited findings

**HadeethEnc (hadeethenc.com), hadith detail page**
- Page outline in the DOM order: breadcrumb → hero (`h1` with a small eyebrow "حديث" plus the hadith's opening phrase as the title) → category tag links (for example القرآن الكريم وعلومه / فضائل القرآن / فضل العناية بالقرآن) → text card → "المعنى الإجمالي" → "من فوائد الحديث" (an `ol.benefits` list) → translations (with a "65 اللغة" count pill) → `<details>` references, collapsed by default, labelled "المراجع" with a count pill (5) → "التصنيفات" → "المزيد" (related hadith) → previous/next pager. — [HadeethEnc hadith 5907](https://hadeethenc.com/ar/browse/hadith/5907)
- Grade display: a `<dl class="hd-grades__list">` row of chips inside the text card's `figcaption`. Each chip has a visually-hidden `<dt>` (درجة الحديث / التخريج / المصدر) and a visible value (صحيح / متفق عليه / صحيح مسلم - 791). The label stays available to screen readers while the eye sees only short values. On mobile the footer strip has `padding: 11px 16px` and the card's bottom radius is 18px. — [HadeethEnc hadith 5907](https://hadeethenc.com/ar/browse/hadith/5907); CSS [hadeeth.css](https://hadeethenc.com/assets_v2/css/pages/hadeeth.css)
- Typography (measured from CSS):
  - Hadith text `.hd-text__alt`: 'Noto Naskh Arabic' at weight 500, `clamp(18px,1.08vw,22px)` on desktop and 17px on mobile, line-height 1.95.
  - Explanation `.hd-text__matn`: `clamp(17px,1.02vw,20px)`, line-height 1.9.
  - Benefits: 18–21px at weight 600, numbered with a CSS counter.
  - Section titles: `clamp(22px,2.4vw,26px)` / 1.4 in `--font-display: 'Thmanyah Serif Display','Amiri',serif`.
  - UI sans: 'Thmanyah Sans','Janna'.
  - Prophetic words are coloured olive `#7C7C02` (`.c3`).
  - Tag chips on mobile: 11.5px with `min-height:30px`.

  Source: [HadeethEnc hadeeth.css](https://hadeethenc.com/assets_v2/css/pages/hadeeth.css) and [base.css](https://hadeethenc.com/assets_v2/css/base.css)
- Other page features:
  - Long explanations end in a "read more" control (`.hd-text__more`).
  - The text has a `js-resizable` font-size control.
  - The share menu offers three actions: مشاركة الرابط / مشاركة كصورة / QR. The share-as-image card template contains the site label, the narrator intro ("عن أبي موسى… قال:"), the text, the grade ("صحيح") and the reference ("صحيح مسلم - 791").
  - There is a print/copy modal with a preview, and a "أرسل ملاحظة" (report an error) modal.

  Source: [HadeethEnc hadith 5907](https://hadeethenc.com/ar/browse/hadith/5907)

**Quran.com, verse with tafsir and reflections (Arabic UI)**
- The study panel has tabs: تفاسير / الطبقات / فوائد / تدبرات / الإجابات / قراءات / الحديث, plus an "Aa" font control and a tafsir-source selector ("التفسير الميسر") with a language selector. The reflections view shows fewer tabs plus "محتوى ذو صلة". — [Quran.com tafsir 2:255](https://quran.com/ar/2:255/tafsirs/ar-tafsir-muyassar), [reflections 2:255](https://quran.com/ar/2:255/reflections)
- The verse comes first, with an action row above it: reference "٢٥٥:٢", play, bookmark, copy, share, and more. The commentary follows directly under the verse inside the same sheet, and surah/ayah steppers sit at the top (screenshot, 375px). — [Quran.com reflections 2:255](https://quran.com/ar/2:255/reflections)
- Measured at 375px:
  - Tafsir body is 18px in the "Kitab" font with `line-height: normal`. The CSS allows an override through `--tafsir-body-line-height`, and paragraphs inside tafsir get `opacity: .85`.
  - Verse text in the reflections view was 27.5px with a 37.2px line-height (about 1.35, in a Nastaliq/Uthmani stack).
  - The tafsir font scale has 6 steps from 0.85rem to 2.1rem; Quranic words quoted inside tafsir use the UthmanicHafs font at "larger".

  Source: [Quran.com tafsir page](https://quran.com/ar/2:255/tafsirs/ar-tafsir-muyassar) and its CSS bundle
- Reflections carry an authority label as a standing disclaimer: "التدبرات هي آراء شخصية (يتم مراجعتها لضمان الجودة) ولا ينبغي اعتبارها تفسيرات مُعتمدة". Each reflection shows the author/organisation with a follow button, a relative date, "المراجع", the verse chip "آية ٢٥٥:٢", a truncated body ending in "عرض المزيد", and counters. The list can be sorted by الأحدث or الأكثر شيوعًا. — [Quran.com reflections 2:255](https://quran.com/ar/2:255/reflections)

**Sunnah.com**
- The Arabic text is set in "KFGQPC Uthman Taha Naskh". It measured 19px with a 34.2px line-height (1.8) at 1280px, and 25px with a 45px line-height (1.8) at 375px. English measured 16px/24px on mobile. The sanad has its own class (`arabic_sanad`), separate from the matn (`arabic_text_details`). — [Sunnah.com Riyad as-Salihin 1](https://sunnah.com/riyadussalihin:1), [Tirmidhi 2516](https://sunnah.com/tirmidhi:2516)
- The grade is a small table: "Grade: **Hasan** (Darussalam)". It names who graded the hadith, at 14px. The reference block lists "Reference / In-book reference / English translation" as label : value rows. The per-hadith actions are permalink, report, share and copy. — [Sunnah.com Tirmidhi 2516](https://sunnah.com/tirmidhi:2516)
- Pattern to avoid: on mobile the English is justified and shows wide word gaps (screenshot). Bilingual book headings also sit in two columns side by side, which squeezes the 375px width. — [Sunnah.com Tirmidhi 2516](https://sunnah.com/tirmidhi:2516)

**Dorar.net (الموسوعة الحديثية), search result card**
- The card has five parts:
  - the hadith text, with the search terms highlighted in red;
  - a tinted green block "خلاصة حكم المحدث : صحيح" (measured 21.3px, line-height 38.4px = 1.8);
  - inline metadata "الراوي | المحدث | المصدر | الصفحة أو الرقم | التخريج", with each value in a brown accent;
  - "التصنيف الموضوعي" chips such as "رقائق وزهد - التوكل واليقين";
  - link row: أحاديث مشابهة | أصول الحديث | شرح حديث مشابه | أسباب ورود الحديث.

  Source: [Dorar search](https://dorar.net/hadith/search?q=احفظ+الله+يحفظك)
- The hadith text is in a Naskh face, about 22–24px on mobile (estimated from a screenshot; the card container computed 16px/28.8px in "Dubai"). — same URL
- Patterns to avoid: the pipe-separated metadata wraps mid-pair on 375px ("| المحدث :" is orphaned on one line, its value on the next). Long topic chips also break across two lines. — same URL (screenshot)

**Usul.ai, book reader**
- The book header lays out its metadata as label/value pairs: Editor, Publisher, Edition, Publication Year, Publisher Location. It also shows Genres, Regions and Empires & Eras as chips, the title in both Arabic and transliteration, and "Al-Nawawī - 676 AH". The toolbar has a source-edition selector ("Shamela (Turath.io)"), an AI button, search and a TOC, and each passage has a "Copy" button. The Arabic body is a Naskh serif at about 20px (estimated from a screenshot). — [Usul Riyad al-Salihin](https://usul.ai/t/riyad-salihin)
- The home page indexes genres with counts, for example "Hadith and its sciences 2,964 Texts". — [usul.ai](https://usul.ai)

**Tarteel / Muslim Pro (App Store listings only; no reader was opened)**
- Tarteel's listing mentions an Adaptive Mushaf (Madani or Indo-Pak script, Ayah markers can be hidden) and right-to-left footnote alignment fixes in 5.80.5. It does not mention tafsir, sharing or font controls. Latest version 5.83.4. — [Tarteel App Store](https://apps.apple.com/us/app/tarteel-quran-memorization/id1391009396)
- Muslim Pro's listing describes "Inspiration" info-bites that pair a verse with a short reflection, plus a Today feed. The listing has no hadith grading or share-as-image details. Version 17.12 (Nov 26). — [Muslim Pro App Store](https://apps.apple.com/us/app/muslim-pro-quran-athan-prayer/id388389451)

### Inferences
- **Borrow the HadeethEnc layering for Thekra's detail page.** The text card ends in a grade-chip footer: grade / مُخرِّج / source+number, with hidden `<dt>` labels. Under it come titled sections in a fixed order: "المعنى" (short) → "فوائد" (numbered, larger and bolder than the explanation) → "لماذا هذا النص في هذا الموضوع" → references in a collapsed `<details>` with a count. This lets a phone reader stop after the text and the grade, and open the deeper layers only by choice.
- **Name the grader, as Sunnah.com and Dorar do** ("صحيح — الألباني" or "حكم المحدث"), rather than a bare coloured badge. Dorar's tinted block makes the grade the second thing the eye lands on, which is right for a reminder product where authenticity is the trust signal.
- **Borrow Quran.com's authority labelling.** Reviewed scholarly commentary (sharh/tafsir) and anything opinion-like (Thekra's "why this text" line, user notes) should carry visibly different labels. Quran.com's one-line disclaimer on reflections is the model.
- **Type numbers that work on a phone for classical Arabic:**
  - matn/verse: 19–25px with a Naskh face at line-height 1.8–1.95 (Sunnah.com 25/45; HadeethEnc 17/1.95);
  - commentary: one step smaller at 17–18px, line-height about 1.9 (not "normal" as on Quran.com);
  - benefits: may be bolder (HadeethEnc uses weight 600).
- **Avoid on 375px:**
  - justified Latin text (Sunnah.com);
  - pipe-separated inline metadata that wraps mid-pair (Dorar);
  - multi-line wrapping chips (Dorar).

  Use stacked label/value rows (as Usul does) or single-line chips with ellipsis.
- **Share-as-image** in HadeethEnc always carries the grade and reference. Thekra's share card should never drop them.

### Gaps
- Dorar's dedicated sharh page (`dorar.net/hadith/sharh/...`) was not opened; the link found pointed to a refs index. Its layering is described only from the search card's links.
- Tarteel's and Muslim Pro's actual reader screens were not opened (app-only, and the App Store screenshots had no captions). Their type sizes are unknown.
- The Usul Arabic body size is an estimate; the computed style returned nothing.
- Quran.com's "الطبقات" (layers) tab content was not opened.

## 2. How a single quote with attribution and long-form Arabic are handled (Readwise, Kindle, Daily Stoic, Are.na, Thmanyah, Al Jazeera, Asharq, Manshoor)

### Takeaway
Long-form Arabic sites settle on an 18px body at line-height 1.5–1.78 with a measure of about 310–340px on a 375px screen. Readwise's Daily Review offers the most useful single-card interaction model: one highlight at a time, quick keep/discard, "View in source", and a mastery/frequency system that sharply lowers the chance a card returns soon after it was shown.

### Cited findings
- **Thmanyah article, measured at 375px.**
  - Body: IBM Plex Sans Arabic, 18px with a 32px line-height (1.78), `text-align: justify`, colour rgb(41,41,45) on an off-white background, a 311px measure, and 16px between paragraphs. The h1 is 32/38.
  - Byline: author names in an orange accent, then "في [النشرة] من ثمانية · date", then the deck (standfirst) under the title.

  Source: [Thmanyah post](https://thmanyah.com/post/1ngnwwk888_1jhggnmybp)
- **Al Jazeera, an article reached from the "قراءات طويلة" hub at /dimensions, measured at 375px.** Body: "Al Jazeera New" at 18px with a 27px line-height (1.5), right-aligned (not justified), 24px paragraph spacing and a 340px measure. Blockquotes are 20/30. — [Al Jazeera article](https://www.aljazeera.net/politics/2026/12/2/الكونفوشيوسية-وبناء-النموذج-الصيني); hub [aljazeera.net/dimensions](https://www.aljazeera.net/midan/) (redirected)
- HadeethEnc uses Thmanyah's typefaces ('Thmanyah Serif Display' for section titles, 'Thmanyah Sans' for the UI). That shows the editorial Arabic look is already being used on a religious-text site. — [HadeethEnc base.css](https://hadeethenc.com/assets_v2/css/base.css)
- **Readwise Daily Review**
  - It runs in two modes: Review Mode shows one highlight at a time, and Scroll Mode shows the whole review on one page.
  - Per-card actions: Keep/Discard, Master, Favorite, Tag, Note, Edit, Share, Copy, Done, "View in [Source]", "Find similar highlights".
  - Text-to-speech has speed control.
  - Frequency Tuning works per source. Each time a highlight is shown, its chance of resurfacing drops sharply. Mastery half-lives are 7, 14 and 28 days.
  - A "Highlight Quality Filter" drops fragments, and a bonus card closes each review.

  Source: [Readwise docs, reviewing highlights](https://docs.readwise.io/readwise/docs/faqs/reviewing-highlights)
- The Daily Stoic newsletter page promises a short (about 500 word) daily email. The App Store URL I tried returned 404, so the app's daily card was not inspected. — [dailystoic.com newsletter](https://dailystoic.com/daily-stoic-email/)

### Inferences
- For Thekra's sharh/"study" body, editorial Arabic numbers apply: 18px, line-height 1.7–1.8, a measure of at most 340px on a phone, and 16–24px between paragraphs.
  - Prefer right-aligned text over justify on mobile. Al Jazeera does this, and Sunnah.com's justified text shows how justify opens gaps at narrow widths. Thmanyah gets away with justify in Arabic, but that is riskier for text with diacritics.
- The Thmanyah byline pattern of "who · where · when" maps directly onto "الراوي · المصدر · الدرجة" under a hadith title.
- Readwise's resurfacing model fits Thekra's reminder loop: show one text, offer "keep it in my reminders / show less", and lower the repeat chance after each showing. "View in source" maps to "افتح الموضوع".

### Gaps
- Kindle highlights, Are.na channels, Asharq and Manshoor were not opened in this pass, so no measurements for them.
- The Daily Stoic app's daily screen was not reached (App Store 404). Treat any claim about it as unverified.

## 3. How these products structure an index of many topics and topic pages with filters

### Takeaway
HadeethEnc's category page is the closest model for Thekra's topic pages. It has a hero with a total count, subcategory chips that each carry a count, an in-list "بحث في العناوين" filter, and rows titled by the text's opening phrase. Sunnah.com's book index shows each book as a numbered row with its Arabic name and a range ("680 to 726"), which is useful as a compact "how much is inside" cue.

### Cited findings
- **HadeethEnc category "القرآن الكريم وعلومه"**
  - The hero shows the total (197) and pills for "قائمة الأحاديث" and "التصنيفات الفرعية" (5).
  - A side panel (`<details>`, collapsible on mobile) lists the subcategories with counts: نزول القرآن وجمعه 76، القراءات والتجويد 19، تفسير القرآن 47، مباحث قرآنية عامة 26، فضائل القرآن 41.
  - The list panel has a "بحث في العناوين" input.
  - Each row has a title (the hadith's opening words), a language row ("عربي / الإنجليزية / الأوردية / المزيد +63") and a share button.

  Source: [HadeethEnc category 1](https://hadeethenc.com/ar/browse/category/1)
- **Sunnah.com Riyad as-Salihin index**
  - A short intro paragraph.
  - 20 book rows. Each row has a number, the English name, the Arabic name on the opposite side, and the hadith range, for example "1 The Book of Good Manners كتاب الأدب 680 to 726".
  - Rows have alternating backgrounds on a dark theme.

  Source: [Sunnah.com Riyad as-Salihin](https://sunnah.com/riyadussalihin)
- Dorar groups results by audience in two tabs with counts: "لغير المتخصص (25)" and "للمتخصص في علم الحديث (59)". It also has two search modes, بحث بالكلمة and بحث موضوعي, with the latter marked "جديد". Every hadith carries a topical path chip of the form "Parent - Child". — [Dorar search](https://dorar.net/hadith/search?q=احفظ+الله+يحفظك)
- Usul indexes its genres with counts in a horizontal carousel ("Jurisprudence and its principles 5,852 Texts"). — [usul.ai](https://usul.ai)

### Inferences
- For Thekra's topic page (a sin or a good deed):
  - hero = topic name, total count and a one-line definition;
  - type chips with counts, for example آيات 12 · أحاديث 9 · آثار 4;
  - optional theme chips with counts, following HadeethEnc's subcategory counts;
  - rows titled by the text's first phrase with a small grade chip, not full texts.

  Full texts belong on the detail page or in an expandable row.
- For the 84/80/77 indexes, use numbered rows (as Sunnah.com does) carrying a small "how many texts" count, with a sticky in-list filter ("ابحث في الكبائر"). On a phone, single-column numbered rows beat a card grid. Keep the number, since the canonical numbering (شعب الإيمان 77) is itself meaningful.
- Dorar's audience split (beginner vs specialist) is a strong idea for Thekra: a default "للتذكير" view, with full takhrij and isnad behind a "للمتخصص" toggle.

### Gaps
- No product I opened showed alphabetical (أ-ي) jump navigation for an Arabic topic index. Whether alphabetical or grouped indexes work better for 84+ items is untested here.
- Are.na channel index structure was not examined.

## 4. Search over topics and themes

### Takeaway
Quran.com shows a total ("نتائج البحث: ١٩٠") and each result carries an inline reference in Arabic-Indic numerals ("(البقرة ١٥٣:٢)"). Dorar highlights the matched words in red and lets the reader switch between word search and topical search. HadeethEnc adds a natural-language "smart assistant" with example queries.

### Cited findings
- Quran.com search for "الصبر": "نتائج البحث: ١٩٠". Results show the verse text followed by "(سورة آية:سورة)" in Arabic-Indic digits, some with a translation line underneath. — [Quran.com search](https://quran.com/ar/search?q=الصبر)
- Dorar:
  - a word vs topic search toggle;
  - a settings (gear) icon next to the search field;
  - red highlighting of query words in the matn;
  - a sticky bottom toolbar with search, report, share, dark mode and a font-size "أ" control.

  Source: [Dorar search](https://dorar.net/hadith/search?q=احفظ+الله+يحفظك) (screenshot at 375px)
- HadeethEnc's smart assistant shows example query buttons, for example "أحاديث عن فضل الصبر مترجمة للإسبانية" and "أحاديث عن بر الوالدين بالإنجليزية". — [HadeethEnc hadith 5907](https://hadeethenc.com/ar/browse/hadith/5907)

### Inferences
- Thekra's search should return topics first, grouped (كبيرة / عمل صالح / شعبة إيمان) with counts, and individual texts second, with the matched words highlighted (borrowed from Dorar). The result count goes at the top (borrowed from Quran.com).
- Example-query chips (borrowed from HadeethEnc) help on an empty search state, for example "الغيبة", "بر الوالدين", "الصبر عند المصيبة".

### Gaps
- Arabic morphology handling (searching "صبر" and matching "الصابرين") was not tested on any product.

## 5. Which of these look templated or generic, and patterns to avoid

### Takeaway
The weakest surfaces are the dense legacy ones (Dorar, Sunnah.com). Their weakness is not a templated look; it is crude handling of wrapping and alignment at 375px. Newer surfaces (Quran.com reflections, Usul's genre carousel) drift toward generic SaaS patterns: icon-only action rows, social counters, follow buttons, and an "AI-Powered" hero.

### Cited findings
- Usul's home hero is the generic AI-tool pattern: "AI-Powered Islamic Research", "Explore, search, and analyze over 15,000 texts", feature tabs (Advanced Search / AI Chat / Explain Verse…) and a video demo. — [usul.ai](https://usul.ai)
- Quran.com reflections put social mechanics (follow, counters, popularity sort) next to the sacred text. — [Quran.com reflections](https://quran.com/ar/2:255/reflections)
- Dorar has orphaned pipe separators and chips that wrap mid-word. Sunnah.com has a justified English rag and squeezes two languages side by side on mobile. — [Dorar search](https://dorar.net/hadith/search?q=احفظ+الله+يحفظك); [Sunnah.com Tirmidhi 2516](https://sunnah.com/tirmidhi:2516)
- Quran.com leaves the tafsir body's line-height at "normal" by default (CSS variable fallback), which is tight for diacritic-heavy Arabic. — [Quran.com tafsir](https://quran.com/ar/2:255/tafsirs/ar-tafsir-muyassar)

### Inferences
- Avoid, for Thekra:
  - an icon-only toolbar row above the text (Quran.com) without labels: use 1–2 labelled actions (حفظ، مشاركة);
  - social counters on sacred text;
  - inline pipe-delimited metadata;
  - justify on narrow screens;
  - "AI-powered" marketing framing.
- Worth copying for its restraint: HadeethEnc's quiet card, chip footer, numbered benefits and collapsed references.

### Gaps
- The Mobbin and Page Flows libraries were not checked (likely behind a login).
