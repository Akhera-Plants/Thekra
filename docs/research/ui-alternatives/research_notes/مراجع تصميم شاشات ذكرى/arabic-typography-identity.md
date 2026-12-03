# Arabic-first typography and visual identity references for Thekra (ذكرى)

Method note: most numbers below come from computed styles read live in a browser on 2026-12-03. I opened each page in a 1280x900 viewport and ran `getComputedStyle` on the H1, the second long `<p>` (>200 chars), and blockquotes, or I aggregated every text node by font/size/line-height and weighted it by character count. "cpl" means characters per line, computed as text length divided by the number of rendered lines. It counts Arabic characters including spaces, so treat it as an estimate. The browser pane reported `prefers-color-scheme: dark`, so Quran.com and Sunnah.com rendered their dark themes: their colours are dark-theme values, but sizes and fonts are theme-independent. One measurement in the shared browser tab was hijacked by another session (it returned a quran.com 404). I discarded it and re-measured in a private tab.

## 1. How Arabic editorial and product brands set long-form text and UI (Thmanyah, Asharq, Al Jazeera, Manshoor, Mada Masr, Abjjad, and others)

### Takeaway
The serious Arabic publishers use one Arabic-native family for everything, with body text at 18–20px and line-height 1.5–1.8. Text runs about 70–78 characters per line in a column of roughly 670–770px, with no letter-spacing anywhere, and the hierarchy comes from weight (400 to 700) rather than extra typefaces. thmanyah.com itself does not use the Thmanyah typeface on the web: it serves IBM Plex Sans Arabic on a warm off-white page.

### Cited Findings
**Thmanyah (ثمانية)**
- thmanyah.com (home) runs `dir="rtl"`. Every measured text element uses `"IBM Plex Sans Arabic"`, with weights 400, 500, 600 and 700 loaded. A Latin serif, `LYON` (500/600), is declared but was not loaded on the home page. No font named Thmanyah was loaded. Body background is `rgb(246,244,238)` (#F6F4EE, a warm off-white). Home-page section heading (h2) is 24px/29.6px, weight 600, `rgba(0,0,0,.88)`. — [thmanyah.com](https://thmanyah.com/)
- Thmanyah article body: IBM Plex Sans Arabic 18px with line-height 32px (ratio 1.78), weight 400, colour `rgb(41,41,45)` (#29292D, not pure black). It is justified (`text-align: justify`), with a 16px paragraph gap. The paragraph is 668px wide inside a `max-width: 700px` column, about 74 cpl (estimate). — [Thmanyah article «من فاز؟ ومن كان يستحق الفوز؟»](https://thmanyah.com/post/1ngnwwk888_1jhggnmybp)
- In the same article, the H1 is 32px/38px (1.19), weight 700, black. In-article H2 is 30px/34.5px (1.15), weight 700. The figcaption is 14px, `#4D4D4D`, centred. Headings are tight (about 1.15–1.2) and body text is loose (1.78). — [same article](https://thmanyah.com/post/1ngnwwk888_1jhggnmybp)
- The Thmanyah typeface ("خط ثمانية") is now free to download through an email form. Thmanyah says it is the face used in its media productions over past years. It is licensed for commercial use (logos, websites, apps, print) and ships only as OTF. You may not redistribute, modify or rename it. I could not open the help-centre article directly (HTTP 403), so this comes from the search snippet of Thmanyah's own help centre. — [ask.thmanyah.com «Thmanyah Font for Everyone»](https://ask.thmanyah.com/hc/en-001/articles/45993930027281-Thmanyah-Font-for-Everyone)

**Al Jazeera Net**
- Al Jazeera uses a single custom variable family, `"Al Jazeera New"` (weights 100–900), with named fallbacks `"Al Jazeera New Fallback"` and `"Al Jazeera New Fallback Android"`. Only that one family was loaded. — [aljazeera.net opinion article](https://www.aljazeera.net/opinions/2026/12/2/%d8%ad%d8%a7%d8%af%d8%ab-%d8%a7%d9%84%d9%88%d8%b1%d8%a7%d9%82-%d8%a7%d9%84%d8%b5%d9%88%d8%b1%d8%a9-%d9%84%d9%8a%d8%b3%d8%aa-%d9%82%d8%a7%d8%aa%d9%85%d8%a9-%d8%a3%d9%88-%d9%88%d8%b1%d8%af%d9%8a%d8%a9)
- Al Jazeera body text is 20px/30px (1.50), weight 400, `rgb(15,15,15)` on white, `text-align: right` (ragged, not justified), with a 24px paragraph gap. The column is 769px inside `max-width: 772px`, about 78 cpl (estimate). — [same](https://www.aljazeera.net/opinions/2026/12/2/%d8%ad%d8%a7%d8%af%d8%ab-%d8%a7%d9%84%d9%88%d8%b1%d8%a7%d9%82-%d8%a7%d9%84%d8%b5%d9%88%d8%b1%d8%a9-%d9%84%d9%8a%d8%b3%d8%aa-%d9%82%d8%a7%d8%aa%d9%85%d8%a9-%d8%a3%d9%88-%d9%88%d8%b1%d8%af%d9%8a%d8%a9)
- Al Jazeera H1 is 40px/60px (1.50), weight 700. The pull quote (blockquote) is 24px/36px, weight 700, centred, in the same family. Nav links are 16px/24px, weight 700. A uniform 1.5 ratio is used from body to H1. — [same](https://www.aljazeera.net/opinions/2026/12/2/%d8%ad%d8%a7%d8%af%d8%ab-%d8%a7%d9%84%d9%88%d8%b1%d8%a7%d9%82-%d8%a7%d9%84%d8%b5%d9%88%d8%b1%d8%a9-%d9%84%d9%8a%d8%b3%d8%aa-%d9%82%d8%a7%d8%aa%d9%85%d8%a9-%d8%a3%d9%88-%d9%88%d8%b1%d8%af%d9%8a%d8%a9)

**Asharq News (الشرق للأخبار)**
- Asharq self-hosts a custom family through Next.js (computed name `__asharqFonts_d2a825`, three woff2 files, weights 400, 700 and 900), with `local("Arial")` as the metric fallback. `Noto Sans Arabic` is also declared. The home page sets body text at 16px/24px on `rgb(248,248,248)`. — [asharq.com](https://asharq.com/)
- The H1 on an Asharq page was 36px/52px (1.44), weight 700. Caveat: the article URL I tried returned a 404 page in the same template, so this is a template value, not a measured article body. Card links are 14px/20px, weight 700. — [asharq.com page](https://asharq.com/politics/204975/)

**Manshoor (منشور)**
- Manshoor loads `BrandoArabicBlack`, `BrandoArabicSemiBold` and `SymbioARMedium`. Article H1 is BrandoArabic Black 48px/66px (1.375), colour `rgb(14,29,67)` (#0E1D43, deep navy, not black). The standfirst is 20px/28px. A yellow accent `rgb(242,213,3)` (#F2D503) appears on a label, so the identity is navy plus one loud accent. Body paragraphs did not expose measurable `<p>` text (gap). — [Manshoor article «لماذا جيل زد في الكويت.. لا يقرأ؟»](https://manshoor.com/arts-and-culture/%D9%84%D9%85%D8%A7%D8%B0%D8%A7-%D8%AC%D9%8A%D9%84-%D8%B2%D8%AF-%D9%81%D9%8A-%D8%A7%D9%84%D9%83%D9%88%D9%8A%D8%AA-%D9%84%D8%A7-%D9%8A%D9%82%D8%B1%D8%A3%D8%9F/)

**Mada Masr (مدى مصر)**
- The Arabic home page loads `Noto Naskh Arabic`, `Noto Kufi Arabic` (400) and `pt_sans_narrowregular`, which reads as Naskh for reading and Kufi for display/UI. The page builds its links in JS, and my scripts could not reach an article, so I have no body measurements. — [madamasr.com/ar](https://www.madamasr.com/ar/)

**Abjjad (أبجد, e-book and audiobook platform)**
- Abjjad loads `Noto Naskh Arabic` (400–700), `Noto Kufi Arabic` (100–600) and `HelveticaNeueLTW20-Bold`. Most UI text is set in Naskh at very small sizes: card titles are 13px/19.5px weight 600, meta text 11px/19.8px, list text 10.5px/16.8px. Some UI text is in Kufi at 14px/22.75px. This is a negative example: Naskh at 10.5–13px in dense UI, where its small counters and dots crowd. — [abjjad.com](https://www.abjjad.com/)

**Other comparison products (non-Arabic)**
- Medium body text: `source-serif-pro` 20px/32px (1.6), letter-spacing −0.06px, 680px column, about 69 cpl. This is the Latin benchmark that Thmanyah's 700px/18px/1.78 closely mirrors. — [Medium article](https://ev.medium.com/welcome-to-medium-9e53ca408c48)

### Inferences
- The consensus Arabic reading block is 18–20px, line-height 1.5 (Al Jazeera, sans-like text face) to 1.78 (Thmanyah, Plex), a column of about 670–770px, near-black text (#0F0F0F–#29292D) and no tracking. For Thekra's commentary or explanation text on the web, 18px/1.75–1.8 in a column of at most about 680px is well supported.
- Headings stay in the same family and get their hierarchy from weight (600–700) and tight leading (1.15–1.2 at Thmanyah). Nobody measured here uses a second display face for H1, except Manshoor's dedicated Black cut.
- Justified Arabic is used by Thmanyah and ragged-right by Al Jazeera. Without kashida-aware justification, browser justify only stretches spaces, which W3C warns causes rivers (see section 5). Ragged text is the safer default for a reminder app with short texts.
- Thmanyah's own web product chose IBM Plex Sans Arabic over its house font, and Thekra already uses the Thmanyah font for UI. That is fine, but the free licence forbids redistribution and modification, and the help centre says the font is offered only as OTF. Check the licence before self-hosting it as woff2 (an unverified licence risk).

### Gaps
- Arab News Arabic, Rasif22, Atlas, Kotobi, Wajeez and Kitab Sawti were not measured. Raseef22.net navigation was refused by the browser twice. The others are mostly app-only, and their marketing sites would not show reading typography.
- Thmanyah's native apps were not inspected, so I could not confirm whether they use the Thmanyah typeface or Plex.
- I found no source listing the Thmanyah font's styles or weights. The official font page was not reachable.

## 2. How Quran and hadith sites set Uthmani/KFGQPC text, ayah markers and line-height

### Takeaway
Every serious Quran or hadith site gives heavily vowelled text a line-height of 1.8 or more (Quran Foundation recommends 2–2.5) and a size 1.3–1.5x the UI size. Each sets scripture in a dedicated Mushaf or Naskh face that is distinct from the UI face. Sunnah.com shows a pattern Thekra can borrow directly: the isnad (sanad) is set in the same face as the matn but de-emphasised by colour.

### Cited Findings
- Quran Foundation (the API behind Quran.com) documents three render paths: Unicode `UthmanicHafs` (QPC Hafs, the simplest, a single font); QCF V2 per-page glyph fonts `p{1..604}-v2` (the Madani Mushaf look); and QCF V4 tajweed colour fonts (COLRv1). — [Quran Foundation «Integrating Quran Font Rendering»](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- Quran Foundation's example sizes: Unicode Hafs at `font-size: 28px; line-height: 2`; Mushaf reading lines at 28px with `line-height: 2.5`, `min-height: 48px` and an 8px line gap; QCF V2 at 32px with `line-height: 2.5`; Flutter at 24 with `height: 2`. — [same](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- Ayah end markers: the docs say verse-end glyphs (`char_type_name === 'end'`) should be rendered in the Unicode `UthmanicHafs` font even when the words use QCF, because the numbers render better there. Words are `inline-block` spans separated by real space nodes. The docs also give a Firefox QCF V1 crowding fix: `word-spacing: 0.05em`. — [same](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- The docs define a 10-step user font scale with default 3: QCF V2 at 5.3vw on mobile and 3.2vh on desktop. From scale 4 up they recommend dropping strict Mushaf line breaks and letting text wrap. — [same](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- Tajweed colours: V4 uses CSS `font-palette` with base palettes 0 (Light), 1 (Dark) and 2 (Sepia), and separate OT-SVG dark files for Firefox. — [same](https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/)
- Live Quran.com (Ayat al-Kursi page, Arabic locale): each Quran word is a `GlyphWord_styledWord` span in page font `p42-v2` at 26px with line-height 46.8px (ratio 1.8) and `word-spacing: 0`. Loaded faces: `UthmanicHafs` (markers), `p42-v2`, `surahnames`, `Kitab`, `Figtree` (Latin UI) and `NotoNastaliq` (Urdu). Arabic tafsir and reflections are in `Kitab` at 16px/25.6px (1.6), with other `Kitab` blocks at 20px/27.08px. — [quran.com/ar/ayatul-kursi](https://quran.com/ar/2/255)
- On the same page, the hadith shown under the verse (`AyahPage_hadithArabic`) is 18px/26px (1.44), much smaller and tighter than the Quran's 26px/1.8. Its computed stack starts with `"Noto Nastaliq Arabic"`, then `Figtree`. I could not visually verify whether it actually renders in Nastaliq. If it does, that is a fallback-stack smell (a Urdu face first in the Arabic locale). — [quran.com/ar/ayatul-kursi](https://quran.com/ar/2/255)
- Sunnah.com (Bukhari 1): Arabic hadith text is in `"KFGQPC Uthman Taha Naskh"` (the King Fahd Complex Naskh, not the Mushaf Uthmani) at 19px/34.2px (1.8). The isnad (`.arabic_sanad`) is the same size and face, coloured `rgb(179,182,188)` (muted grey in dark theme), while the matn (`.arabic_text_details`) is `rgb(255,255,255)`. English sits beside it in `Akzidenz Roman` 14px/21px. The Arabic column is 386px wide. — [sunnah.com/bukhari:1](https://sunnah.com/bukhari:1)
- Dorar (الدرر السنية) hadith search: hadith text is in `Amiri` at 22.4px/40.32px (1.8), colour #555. Grade and source labels are `rgb(174,132,34)` (#AE8422, ochre/gold). Badges are `rgb(82,127,75)` (#527F4B, green) and "explain" links `rgb(51,181,229)` (cyan). UI chrome is in the `Dubai` font at 16px/28.8px, with 12.8px side-nav items. The page uses at least four text colours on #F9F9F9. — [dorar.net hadith search](https://dorar.net/hadith/search?q=%D8%A5%D9%86%D9%85%D8%A7+%D8%A7%D9%84%D8%A3%D8%B9%D9%85%D8%A7%D9%84+%D8%A8%D8%A7%D9%84%D9%86%D9%8A%D8%A7%D8%AA)
- Amiri (and the separate Amiri Quran family) is described by Google Fonts as a Naskh revival of the Bulaq/Amiria Press type, "one of the few metal typefaces" used to typeset the Quran. Amiri Quran uses COLRv0/CPAL/SVG colour tables. Designers: Khaled Hosny and Sebastian Kosch. — [Google Fonts: Amiri Quran](https://fonts.google.com/specimen/Amiri+Quran/about)
- The King Fahd Complex lists "KFGQPC Uthmanic Script HAFS" as built in-house and free of charge (from a search snippet of its font page; the page itself returned 302 and then 404 when fetched). A third-party licence file says the font may not be reproduced or modified without the Complex's written approval. These two sources conflict on what "free" permits. — [qurancomplex font introduction (search snippet)](https://fonts.qurancomplex.gov.sa/wp02/en/?p=19); [scancode licence record](https://scancode-licensedb.aboutcode.org/kfgqpc-uthmanic-script-hafs.LICENSE)
- Tarteel's QUL docs say V4 glyph fonts are disabled "at the moment", which conflicts with the Quran Foundation docs above, so check before depending on V4. — [QUL glyph-based fonts](https://qul.tarteel.ai/docs/glyph-based)
- tarteel.ai's marketing site is Latin-first: `Inter` and `Open Sauce Sans` only, with no Arabic face loaded on the home page. — [tarteel.ai](https://tarteel.ai/)

### Inferences
- There is a clear three-tier ladder that Thekra can adopt:
  - Quran: Mushaf face at about 1.45x body size, line-height 1.8–2.2.
  - Hadith and athar: Naskh face (KFGQPC Uthman Taha Naskh or Amiri) at about 1.05–1.2x body, line-height 1.8.
  - UI and commentary: sans at 16–18px, line-height 1.5–1.6.

  Sunnah.com (19px/1.8) and Dorar (22.4px/1.8) both use 1.8 for hadith. Quran.com uses 1.8 at 26px, and the Foundation docs go to 2–2.5 for Mushaf lines.
- Separating Quran from hadith by face (Uthmani for Quran, Naskh for hadith), as Sunnah.com does with Uthman Taha Naskh and Quran.com does with QCF, is a recognised convention. It also signals that hadith is not Quran without needing ornament.
- Thekra can borrow the "sanad muted, matn full colour" treatment directly: one face and one size, with a secondary text token for the chain. Dorar's approach (gold grade labels plus green badges plus cyan links) is the anti-pattern for a green-only brand, because it adds three competing accents.
- Ayah markers: render the end-of-ayah glyph from the Unicode UthmanicHafs font, not a custom drawn circle or ornament. This fits the owner's ban on decorative art.

### Gaps
- I could not open qurancomplex.gov.sa's own mushaf typography pages (redirects and a 404), so there are no measurements from the Complex itself.
- I did not measure Tarteel's in-app Arabic Quran reader. Only its marketing site was reachable.
- Dorar's single-hadith (sharh) page returned a 404 for the URL I tried. Measurements come from the search-results page.

## 3. Type foundries and specimens: guidance on UI sizes and pairing

### Takeaway
Foundry specimens describe intent (text versus display cuts, legibility goals) but rarely give pixel sizes for UI. The practical guidance comes from separate Text and Display cuts (29LT Zarid), research-based legibility faces (Readex Pro), and superfamilies built for pairing (IBM Plex Sans Arabic, which Thmanyah itself uses).

### Cited Findings
- 29LT Zarid Text has 8 styles (Light, Regular, Medium and Bold, each upright and slanted). Kerning was revisited for "small typeset sizes". Complex ligatures were deliberately kept out of Text and moved to Zarid Display so they would not hurt small-size legibility. Arabic by Pascal Zoghbi, Latin by Ramiro Espinoza (upright) and Jan Fromm (slanted). — [29LT blog: Zarid Text](https://blog.29lt.com/2018/07/25/29lt-zarid-text/) (via search summary); [29LT Zarid Display](https://blog.29lt.com/2019/06/07/29lt-zarid-display/)
- Readex Pro (Nadine Chahine and Thomas Jockin) is Lexend's methodology applied to Arabic. Its stated aim is to make reading easier by "reducing visual noise", with widened letterforms and spacing as the Lexend approach. — [Google Fonts: Readex Pro](https://fonts.google.com/specimen/Readex+Pro/about)
- IBM Plex Sans Arabic (Arabic by Khajag Apelian and Wael Morcos with Bold Monday) is described as "neutral, yet friendly" with "excellent legibility in print, web and mobile interfaces". It is part of a superfamily meant to be mixed (Sans, Serif, Mono). — [Google Fonts: IBM Plex Sans Arabic](https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic/about)
- The Naskh-for-reading, Kufi-for-UI split is used in practice by Mada Masr (Noto Naskh Arabic plus Noto Kufi Arabic) and Abjjad (same pair). — [madamasr.com/ar](https://www.madamasr.com/ar/); [abjjad.com](https://www.abjjad.com/)
- The Thmanyah font is free for commercial apps and web, OTF only, with no redistribution or modification (from the help-centre snippet). — [ask.thmanyah.com](https://ask.thmanyah.com/hc/en-001/articles/45993930027281-Thmanyah-Font-for-Everyone)

### Inferences
- Thekra's current pairing (Thmanyah sans for UI, a Quran face for verses) matches the Quran.com model (Kitab plus QCF) and the Thmanyah model (one sans). The missing tier is a hadith/athar Naskh. Candidates are KFGQPC Uthman Taha Naskh (Sunnah.com), Amiri (Dorar) or Noto Naskh Arabic (Mada Masr). Choose by licence: Amiri and Noto are OFL, while the KFGQPC licence is unclear (see above).
- If Thekra ever needs a second, editorial sans, IBM Plex Sans Arabic is the "proven by Thmanyah" choice. Readex Pro is the legibility-research choice, but its wide forms and spacing may look less classical next to Quran text (an inference; not measured).
- For small UI labels (11–13px), use the sans and not Naskh. Abjjad's 10.5–13px Naskh UI is the counter-example.

### Gaps
- No foundry gave numeric minimum UI sizes for Arabic. The Google Fonts "Introduction to Arabic type" knowledge URL redirected to a general index, so I could not cite its guidance.
- I could not find the Thmanyah typeface's designer credits or style list.

## 4. Calm, restrained non-Islamic products with a single accent

### Takeaway
iA Writer and Medium show that a reading identity can rest on one well-made typeface, generous size (20px), near-greyscale chrome and one saturated accent kept for actions. Calm and Hallow lean on full-bleed photography with white buttons, which transfers less well to Thekra's "no background art" rule.

### Cited Findings
- iA Writer (ia.net/writer) sets body text in its own `iASansDay` at 20px/30px (1.5) in `rgb(26,26,26)`. The dark sections swap to a separate cut, `iASansNight`, so light and dark text use different font files tuned for each polarity. Button and link backgrounds are mostly neutral greys (`rgb(20,20,20)` on 28 elements). The one saturated accent is a P3 blue, `color(display-p3 0 0.75 1)`, on 5 elements. — [ia.net/writer](https://ia.net/writer)
- Readwise Reader's landing page uses `Inter` throughout (16px/25px for body). Text is `rgba(255,255,255,.7)` on black, with a blue action colour `rgb(55,110,242)` and a soft yellow `rgb(251,218,131)` that matches its highlighter metaphor. That is one action colour plus one semantic colour. — [readwise.io/read](https://readwise.io/read)
- Medium: `source-serif-pro` 20px/32px, 680px column, near-zero tracking (−0.06px). Chrome is minimal. — [Medium article](https://ev.medium.com/welcome-to-medium-9e53ca408c48)
- Calm uses `Figtree` (22.5px/33.75px weight 500 for lead text, 18px/28px for body). Buttons are white (`rgb(255,255,255)`) or translucent black over full-bleed imagery, and the page background is transparent with the image behind. — [calm.com](https://www.calm.com/)
- Hallow's home page exposed no measurable text nodes to my script. Button backgrounds were black and `rgb(244,242,245)` (a very light neutral), suggesting a monochrome UI over imagery, but this is a weak observation. — [hallow.com](https://hallow.com/)

### Inferences
- What transfers to Thekra: (a) one typeface family doing all reading work at about 20px; (b) neutral greys for chrome, with the brand green kept for primary actions and active states only, as iA keeps its blue to 5 elements; (c) optionally a separate dark-mode tuning of text weight or colour, as iA's Day and Night cuts do (with a variable font, a slightly lighter weight or higher text opacity in dark mode).
- What does not transfer: Calm's and Hallow's reliance on full-bleed atmospheric photography conflicts with the owner's ban on background ornament art. A plain white or near-white page (Thmanyah uses #F6F4EE, though the owner removed cream) carries the calm instead.
- A single semantic second colour, like Readwise's highlighter yellow, is acceptable only if it encodes meaning. Thekra has no such need, so stay single-accent green.

### Gaps
- I could not read the in-app typography of Hallow, Calm or Readwise Reader. Only their marketing sites were reachable.

## 5. What makes Arabic UI look templated or machine-made

### Takeaway
The measurable tells are: letter-spacing applied to Arabic (it breaks joins or is silently ignored); Latin-first font stacks where Arabic falls through to a fallback; Naskh at tiny UI sizes; too little line-height for harakat; and stacks of competing accent colours. Every high-quality site above avoids all five.

### Cited Findings
- The W3C Arabic layout requirements note that moving joined characters closer or further apart "creates undesirable results". Intra-word adjustment is only possible after right-joining letters (dal, reh), and stretching for emphasis is not equivalent to Latin letter-spacing. — [W3C alreq §4.3.7.1, §7.2.2, §7.3](https://www.w3.org/TR/alreq/)
- The CSS Text spec rule (as summarised from the CSS working-group discussion): if a UA cannot expand cursive text without breaking connections it must apply no spacing between that script's letters. Firefox and WebKit both had bugs where letter-spacing broke Arabic words. — [W3C i18n ISSUE-333](https://www.w3.org/International/track/issues/333); [Mozilla bug 1342835](https://bugzilla.mozilla.org/show_bug.cgi?id=1342835); [WebKit bug 195745](https://bugs.webkit.org/show_bug.cgi?id=195745)
- Real-world symptom: a WPML support thread reports Arabic titles showing broken letters and gaps caused by theme letter-spacing. The fix was resetting it for Arabic headings. — [WPML forum](https://wpml.org/forums/topic/arabic-letters-shows-broken-and-gap-between-the-letters)
- The W3C notes that justification by inter-word space alone causes rivers and uneven colour. Good Arabic justification mixes kashida, alternate shapes and spacing, and excessive kashida also looks unnatural. — [W3C alreq §7.2.1, §7.2.5, §7.2.7](https://www.w3.org/TR/alreq/)
- Arabic ascenders and descenders reach much further than Latin ones, so mixed-script lines need care. The W3C gives no numeric line-height. — [W3C alreq §7.4](https://www.w3.org/TR/alreq/)
- Digits: the W3C distinguishes Arabic-Indic digits U+0660–0669 (Egypt, Saudi Arabia, Iraq) from European digits (Maghreb). Arabic-Indic digits have bidi class AN, which changes ordering in RTL. — [W3C alreq §6.1.2](https://www.w3.org/TR/alreq/)
- Measured tells:
  - tarteel.ai home page loads only Latin faces (Inter, Open Sauce Sans). [tarteel.ai](https://tarteel.ai/)
  - Quran.com's Arabic-locale UI stack begins with `"Noto Nastaliq Arabic"` and then a Latin face (rendering not verified). [quran.com](https://quran.com/ar/2/255)
  - Abjjad sets Naskh at 10.5–11px. [abjjad.com](https://www.abjjad.com/)
  - Dorar uses at least four text colours (ochre, green, cyan, grey). [dorar.net](https://dorar.net/hadith/search?q=%D8%A5%D9%86%D9%85%D8%A7+%D8%A7%D9%84%D8%A3%D8%B9%D9%85%D8%A7%D9%84+%D8%A8%D8%A7%D9%84%D9%86%D9%8A%D8%A7%D8%AA)
- Counter-examples that look crafted all compute `letter-spacing: normal` on Arabic text and load an Arabic-native first family: Thmanyah (IBM Plex Sans Arabic), Al Jazeera (Al Jazeera New), Asharq (custom family), Manshoor (BrandoArabic). — [thmanyah.com](https://thmanyah.com/post/1ngnwwk888_1jhggnmybp); [aljazeera.net](https://www.aljazeera.net/opinions/2026/12/2/%d8%ad%d8%a7%d8%af%d8%ab-%d8%a7%d9%84%d9%88%d8%b1%d8%a7%d9%82-%d8%a7%d9%84%d8%b5%d9%88%d8%b1%d8%a9-%d9%84%d9%8a%d8%b3%d8%aa-%d9%82%d8%a7%d8%aa%d9%85%d8%a9-%d8%a3%d9%88-%d9%88%d8%b1%d8%af%d9%8a%d8%a9); [asharq.com](https://asharq.com/); [manshoor.com](https://manshoor.com/arts-and-culture/%D9%84%D9%85%D8%A7%D8%B0%D8%A7-%D8%AC%D9%8A%D9%84-%D8%B2%D8%AF-%D9%81%D9%8A-%D8%A7%D9%84%D9%83%D9%88%D9%8A%D8%AA-%D9%84%D8%A7-%D9%8A%D9%82%D8%B1%D8%A3%D8%9F/)

### Inferences
- A checklist for Thekra, derived from the cited findings:
  - Force `letter-spacing: normal` on all Arabic. Uppercase-tracked "eyebrow" labels copied from Latin templates are the commonest offender.
  - Put the Arabic family first in every stack, with a named Arabic fallback rather than system-ui or a Latin face.
  - Keep Naskh and Quran faces at 18px or more, with line-height of at least 1.8.
  - Use one accent (green) and express secondary information with grey (the Sunnah.com sanad treatment), not extra hues.
  - Do not justify with plain `text-align: justify` on short reminder texts, because rivers show sooner on narrow phone columns.
  - Pick one digit system on purpose (Arabic-Indic for verse and hadith references fits Quran convention, as in the W3C §6.1.4 surah:verse example) and isolate mixed-direction numbers.
- The other tells named in the brief, gradient headers and domes, crescents or gold arabesques, are not attested by any page I measured among the quality references. None of the crafted sites use gradients behind text. That is an absence, not a cited rule.

### Gaps
- I found no authoritative published list of "templated Arabic UI" tells. The list above is assembled from W3C specs, browser bugs and my own measurements.
- I took no screenshots of templated Arabic sites with gradient headers, so that tell is uncited.
