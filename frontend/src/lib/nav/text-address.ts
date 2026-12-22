/**
 * The addresses of the study pages, checked before any request (round 9, و10 و26). Pure, no imports: the proxy uses it
 * to answer a malformed address with a real 404 before the page streams (under `[locale]/loading.tsx` a `notFound()`
 * inside the page can only send 200 with noindex).
 */

const SURAH_COUNT = 114;
/** Al-Baqarah, the longest surah: no verse number is higher. */
const MOST_AYAHS = 286;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERSE_PATH = /^(?:\/en)?\/quran\/([^/]+)\/([^/]+)\/?$/;
const HADITH_PATH = /^(?:\/en)?\/hadith\/([^/]+)\/?$/;

/** `/quran/{surah}/{ayah}` can name a verse: whole numbers, surah 1–114, ayah 1–286. */
export function isVerseAddress(surah: number, ayah: number): boolean {
  return Number.isInteger(surah) && Number.isInteger(ayah) && surah >= 1 && surah <= SURAH_COUNT && ayah >= 1 && ayah <= MOST_AYAHS;
}

/** Texts are addressed by UUID (`/hadith/{id}`). */
export function isTextId(id: string): boolean {
  return UUID_RE.test(id);
}

/** A verse or hadith path that cannot name anything (`/quran/115/1`, `/hadith/999999999`). Other paths: false. */
export function isMalformedTextPath(pathname: string): boolean {
  const verse = VERSE_PATH.exec(pathname);
  if (verse) return !isVerseAddress(Number(verse[1]), Number(verse[2]));
  const hadith = HADITH_PATH.exec(pathname);
  // A UUID has no `%`: an escaped id is malformed as it stands, and decoding it could throw (`%E0%A4%A`).
  if (hadith) return !isTextId(hadith[1] ?? '');
  return false;
}
