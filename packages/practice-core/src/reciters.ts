/**
 * Quran reciters (owner chat, round 6 §8 «Audio»): the member chooses a reciter in the settings; every verse card then
 * streams that reciter's per-ayah file from EveryAyah (`https://everyayah.com/data/<folder>/<SSS><AAA>.mp3`). Nothing
 * is stored or proxied by Thekra; never hadith audio.
 *
 * The folder names are EveryAyah's directory names (its own list: `https://everyayah.com/data/recitations.js`), kept in
 * this ONE constant ({@link RECITERS}). Checked on 2026-12-20: for every reciter the first, middle and last ayah of
 * each of the 114 surahs answered 200 `audio/mpeg`. All of them live on `https://everyayah.com`, which the web's CSP
 * `media-src` already allows: a reciter from another host needs that list changed too.
 *
 * The choice is `settings.reciter` (synced with the settings record, sync contract «Round 6»); absent = the default
 * ({@link DEFAULT_RECITER}). Owner, 2026-12-21: Alafasy is removed from the list and Al-Husary (murattal) is the default
 * until the owner names another; a removed key reads as the default ({@link RETIRED_RECITER_KEYS}). Pure.
 */
import { nowIso, type IsoTime } from './dates.js';
import { updateSettings, type Store } from './storage.js';

export const EVERYAYAH_ORIGIN = 'https://everyayah.com';
export const EVERYAYAH_DATA = `${EVERYAYAH_ORIGIN}/data/`;

export interface Reciter {
  /** Stable key, stored in the settings. Never reused. */
  key: string;
  /** EveryAyah folder name. */
  folder: string;
  ar: string;
  en: string;
}

export const RECITERS: readonly Reciter[] = [
  { key: 'husary', folder: 'Husary_128kbps', ar: 'محمود خليل الحصري (مرتّل)', en: 'Mahmoud Khalil Al-Husary (murattal)' },
  { key: 'minshawy-murattal', folder: 'Minshawy_Murattal_128kbps', ar: 'محمد صديق المنشاوي (مرتّل)', en: 'Mohamed Siddiq Al-Minshawi (murattal)' },
  { key: 'abdul-basit-murattal', folder: 'Abdul_Basit_Murattal_192kbps', ar: 'عبد الباسط عبد الصمد (مرتّل)', en: 'Abdul Basit Abdul Samad (murattal)' },
  { key: 'sudais', folder: 'Abdurrahmaan_As-Sudais_192kbps', ar: 'عبد الرحمن السديس', en: 'Abdur-Rahman As-Sudais' },
  { key: 'shuraym', folder: 'Saood_ash-Shuraym_128kbps', ar: 'سعود الشريم', en: "Sa'ud Ash-Shuraym" },
  { key: 'maher-muaiqly', folder: 'MaherAlMuaiqly128kbps', ar: 'ماهر المعيقلي', en: 'Maher Al-Muaiqly' },
  { key: 'yasser-dossary', folder: 'Yasser_Ad-Dussary_128kbps', ar: 'ياسر الدوسري', en: 'Yasser Al-Dosari' },
  { key: 'ghamadi', folder: 'Ghamadi_40kbps', ar: 'سعد الغامدي', en: 'Saad Al-Ghamdi' },
  { key: 'nasser-qatami', folder: 'Nasser_Alqatami_128kbps', ar: 'ناصر القطامي', en: 'Nasser Al-Qatami' },
  { key: 'ahmed-ajamy', folder: 'ahmed_ibn_ali_al_ajamy_128kbps', ar: 'أحمد بن علي العجمي', en: 'Ahmed ibn Ali Al-Ajmi' },
  { key: 'abu-bakr-shatri', folder: 'Abu_Bakr_Ash-Shaatree_128kbps', ar: 'أبو بكر الشاطري', en: 'Abu Bakr Ash-Shatri' },
  { key: 'hudhaify', folder: 'Hudhaify_128kbps', ar: 'علي الحذيفي', en: 'Ali Al-Hudhaify' },
  { key: 'muhammad-ayyoub', folder: 'Muhammad_Ayyoub_128kbps', ar: 'محمد أيوب', en: 'Muhammad Ayyub' },
  { key: 'abdullah-basfar', folder: 'Abdullah_Basfar_192kbps', ar: 'عبد الله بصفر', en: 'Abdullah Basfar' },
  { key: 'hani-rifai', folder: 'Hani_Rifai_192kbps', ar: 'هاني الرفاعي', en: 'Hani Ar-Rifai' },
  { key: 'ali-jaber', folder: 'Ali_Jaber_64kbps', ar: 'علي جابر', en: 'Ali Jaber' },
  { key: 'fares-abbad', folder: 'Fares_Abbad_64kbps', ar: 'فارس عباد', en: 'Fares Abbad' },
  { key: 'salah-budair', folder: 'Salah_Al_Budair_128kbps', ar: 'صلاح البدير', en: 'Salah Al-Budair' },
  { key: 'abdul-basit-mujawwad', folder: 'Abdul_Basit_Mujawwad_128kbps', ar: 'عبد الباسط عبد الصمد (مجوّد)', en: 'Abdul Basit Abdul Samad (mujawwad)' },
  { key: 'minshawy-mujawwad', folder: 'Minshawy_Mujawwad_192kbps', ar: 'محمد صديق المنشاوي (مجوّد)', en: 'Mohamed Siddiq Al-Minshawi (mujawwad)' },
  { key: 'husary-mujawwad', folder: 'Husary_128kbps_Mujawwad', ar: 'محمود خليل الحصري (مجوّد)', en: 'Mahmoud Khalil Al-Husary (mujawwad)' },
  { key: 'husary-muallim', folder: 'Husary_Muallim_128kbps', ar: 'محمود خليل الحصري (المصحف المعلّم)', en: 'Mahmoud Khalil Al-Husary (teaching)' },
];

export const RECITER_KEYS: readonly string[] = RECITERS.map((r) => r.key);
export const DEFAULT_RECITER = 'husary';

/**
 * Keys that were in {@link RECITERS} and were removed: never offered again, and a stored or synced one reads as the
 * default (the server stores it as absent instead of rejecting the settings record). An older app build still knows them.
 */
export const RETIRED_RECITER_KEYS: readonly string[] = ['alafasy'];

export function isReciterKey(value: unknown): value is string {
  return typeof value === 'string' && RECITER_KEYS.includes(value);
}

/** The reciter of a key; the default for an unknown or absent key. */
export function reciterOf(key?: string | null): Reciter {
  return RECITERS.find((r) => r.key === key) ?? (RECITERS.find((r) => r.key === DEFAULT_RECITER) as Reciter);
}

/** The member's reciter (settings, else the default). */
export function chosenReciter(store: Pick<Store, 'settings'>): Reciter {
  return reciterOf(store.settings.reciter);
}

/** {@link RECITERS} with the chosen one first, for the list that changes it (owner, 2026-12-22). */
export function recitersChosenFirst(key?: string | null): Reciter[] {
  const chosen = reciterOf(key);
  return [chosen, ...RECITERS.filter((r) => r.key !== chosen.key)];
}

/** The base URL of a reciter's files (ends with `/`). */
export function reciterBaseUrl(key?: string | null): string {
  return `${EVERYAYAH_DATA}${reciterOf(key).folder}/`;
}

/** One ayah's file for a reciter: `…/SSSAAA.mp3`; null for an impossible reference (surah 1–114, ayah 1–286). */
export function ayahAudioUrl(surah: number, ayah: number, reciterKey?: string | null): string | null {
  if (!Number.isInteger(surah) || !Number.isInteger(ayah) || surah < 1 || surah > 114 || ayah < 1 || ayah > 286) return null;
  return `${reciterBaseUrl(reciterKey)}${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;
}

/** Chooses the reciter (`null` = back to the default, stored as absent). Throws on an unknown key. */
export function setReciter(store: Store, key: string | null, now: IsoTime = nowIso()): Store {
  if (key !== null && !isReciterKey(key)) throw new RangeError('Unknown reciter');
  return updateSettings(store, { reciter: key === null || key === DEFAULT_RECITER ? undefined : key }, now);
}
