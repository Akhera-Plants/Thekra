-- Global search (2026-12-20): one stored search key per text, and a trigram index on it.
--
-- Why a stored column: a trigram match is re-checked row by row. With the old expression index on
-- thekra_normalize_ar("textAr") every re-check ran the normaliser again (the word «الله» took 3.3 s on 65k rows);
-- on a stored key the same search takes about 0.2 s, and a topical word (الصلاة) 30 ms.
--
-- Two keys, both padded with one space on each side so «% word %» and «% word%» test word boundaries:
--   * thekra_search_key: every text and every query. Strips tashkeel, Quranic marks, tatweel and invisible
--     direction marks; folds أ إ آ ٱ → ا, ؤ ئ → ء, ى → ي, ة → ه, Persian ی ک, Arabic-Indic digits → 0-9; ءا → ا;
--     anything that is not a letter or a digit becomes one space.
--   * thekra_search_quran_key: the Quran is stored in the Uthmani script (ٱلصَّلَوٰةَ, ءَامَنُوا۟, يَسْـَٔلُونَكَ), but
--     readers type the common spelling (الصلاة, آمنوا, يسألونك). This maps the Uthmani spelling to the common one
--     before the shared key: the dagger alef is an alef (except in the few words the common spelling writes without
--     it: هذا ذلك لكن الرحمن إله أولئك هؤلاء), وٰ before ة is an alef (الصلاة الزكاة الحياة), a hamza with a fatha after
--     a consonant sits on an alef (أرأيتم), small waw/ya after the pronoun هـ are dropped (بِهِۦ = به). Measured on all
--     6,236 verses against the common-spelling text of Quran.com: 99.7% of the words of each verse are found in its
--     key (the old normaliser: 86%). The rules only touch the search key: the stored and shown text is unchanged.
--
-- Both functions are IMMUTABLE (a generated column requires it). Changing one later means a new function and a new
-- column, never CREATE OR REPLACE in place: the stored keys would silently keep the old rules.
-- backend/src/common/text/search-key.ts mirrors thekra_search_key (an e2e test compares them on every topic name).
--
-- On production (Neon) this migration rewrites the "Quote" table once (about 10 s for 65k rows on a laptop, the
-- table is locked while it runs) and builds the index (about 3 s). Take a Neon backup branch first.

CREATE OR REPLACE FUNCTION thekra_search_key(input text)
  RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE
AS $$
DECLARE
  s text := input;
BEGIN
  s := regexp_replace(s, '[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]', '', 'g');
  s := translate(s, U&'\0623\0625\0622\0671\0624\0626\0649\0629\06CC\06A9\0660\0661\0662\0663\0664\0665\0666\0667\0668\0669\06F0\06F1\06F2\06F3\06F4\06F5\06F6\06F7\06F8\06F9',
                    U&'\0627\0627\0627\0627\0621\0621\064A\0647\064A\0643' || '01234567890123456789');
  s := replace(s, U&'\0621\0627', U&'\0627');
  s := lower(s);
  s := regexp_replace(s, '[^\u0621-\u063A\u0641-\u064A0-9a-z]+', ' ', 'g');
  RETURN ' ' || btrim(s) || ' ';
END
$$;

CREATE OR REPLACE FUNCTION thekra_search_quran_key(input text)
  RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE
AS $$
DECLARE
  s text := input;
BEGIN
  s := regexp_replace(s, '\u0640([\u064B-\u0652]*)\u0654', U&'\0621' || '\1', 'g');
  s := regexp_replace(s, '([\u0628-\u0647\u0649][\u064B-\u0652\u0670]*)\u0621\u064E(?!\u0627)', '\1' || U&'\0627', 'g');
  s := regexp_replace(s, '[\u064B-\u0653\u0655-\u065F\u06D6-\u06E4\u06E8-\u06ED]', '', 'g');
  s := replace(s, 'أء', 'أا');
  s := regexp_replace(s, '\u0647[\u06E5\u06E6]', U&'\0647', 'g');
  s := regexp_replace(s, '[\u06E6\u06E7]', U&'\064A', 'g');
  s := replace(s, U&'\06E5', U&'\0648');
  s := regexp_replace(s, '\u0640?\u0654', U&'\0621', 'g');
  s := replace(s, U&'\0640', '');
  s := regexp_replace(s, '\u0649\u0670(?=[\u0621-\u064A])', U&'\0627', 'g');
  s := replace(s, U&'\0648\0670\0629', U&'\0627\0629');
  s := replace(s, U&'\0648\0670\0627', U&'\0627');
  s := replace(s, U&'\0649\0670', U&'\0649');
  s := replace(s, U&'\0670', U&'\0627');
  s := replace(s, 'إلاه', 'إله');
  s := replace(s, 'هاذ', 'هذ');
  s := replace(s, 'ذالك', 'ذلك');
  s := replace(s, 'لاكن', 'لكن');
  s := replace(s, 'رحمان', 'رحمن');
  s := replace(s, 'ولائك', 'ولئك');
  s := replace(s, 'هاؤلاء', 'هؤلاء');
  s := replace(s, 'ٱليل', 'ٱلليل');
  s := replace(s, 'ٱلاتى', 'ٱللاتى');
  RETURN thekra_search_key(s);
END
$$;

ALTER TABLE "Quote" ADD COLUMN "searchKey" TEXT GENERATED ALWAYS AS (
  CASE WHEN "type" = 'QURAN_VERSE' THEN thekra_search_quran_key("textAr") ELSE thekra_search_key("textAr") END
) STORED;

CREATE INDEX "Quote_searchKey_trgm_idx" ON "Quote" USING GIN ("searchKey" gin_trgm_ops);
