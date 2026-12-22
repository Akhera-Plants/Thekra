/**
 * Shapes served by `GET /v1/practice/catalog` and `GET /v1/calendar/occasions`.
 * The catalog objects are exactly the entries of backend/prisma/taxonomy/deed-schedules.yaml and
 * sin-programs.yaml (reviewed content; the app never writes religious text of its own).
 */

import type { DeedWindow, HabitMakeUp, HabitTrack, SinTrack, PeopleCircle, PlanUnit, RakahCount, Rule, SinCategory, SinReturns, Stage, VaultPayload } from '@thekra/practice-core';

export type Basis = 'text' | 'organizational';

export interface CatalogOccasion {
  key: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  rule: Rule;
  basis: Basis;
  evidence: string[];
}

export interface CatalogHabit {
  key: string;
  /** `periodic`: a template of «أعمال دورية» (8 periodic acts, not the 3 saplings). */
  kind?: 'periodic';
  /** A people list: people are added on the kinship screen with this circle. */
  people?: PeopleCircle;
  /**
   * How the habit is managed (practice-core `HabitTrack`, owner 2026-12-22): «بلا وقت» for `counted` and `heart`, never
   * offered when `chapter`. Absent in a catalog served before it.
   */
  track?: HabitTrack;
  /** A chapter: the habits its page points to (keys), or `evening-review` for «محاسبة المساء». */
  see?: string[];
  /** Reminded before its prayer, not after it (صلاة الجماعة). */
  beforePrayer?: true;
  titleAr: string;
  titleEn: string;
  deed: string;
  unit: PlanUnit;
  unitLabelAr: string;
  unitLabelEn: string;
  /** Prayer habits: the amount is said in rak'ahs (`pairs`: 2, 4, 6…; `odd`: 1, 3, 5…). */
  rakah?: RakahCount;
  start: { far: number; near: number };
  ceiling?: number;
  /** About how many seconds one unit takes (a time estimate only); the setup offers it in minutes, to keep or change. */
  unitSeconds?: number;
  defaultRule: Rule;
  timeHintAr?: string;
  timeHintEn?: string;
  defaultSlots: string[];
  /**
   * When the deed may be done (owner, 2026-11-01): only its anchors and fixed times inside it are offered
   * (`src/lib/practice/deed-window.ts`). Absent: any time and any anchor.
   */
  window?: DeedWindow;
  basis: Basis;
  evidence: string[];
  /** عادة من باب خير عام (الإخلاص، غضّ البصر…): مرة في اليوم، بلا أدلة خاصة بها. غائبة في العادات المكتوبة. */
  generic?: true;
  /**
   * «منهجية الزلّات»: a habit of leaving a sin, counted by slips at the end of the day; what one slip is, and `haqq_ibad`
   * when the sin wrongs people (its near target is 0 from the first day).
   */
  slips?: { ar: string; en: string; category?: SinCategory };
  /** What becomes of a day that passed without it (practice-core `make-up.ts`). Absent in a catalog served before it. */
  makeup?: HabitMakeUp;
}

export interface StageContent {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  lines?: number[];
  evidence?: string[];
}

/** A scholar's words quoted as they are, after our intro line (round 8: S2). */
export interface QuotedRuling {
  titleAr: string;
  titleEn: string;
  introAr: string;
  introEn: string;
  textAr: string;
  textEn: string;
  sourceAr: string;
  sourceEn: string;
}

export interface SinProgramsCommon {
  willQuestionAr: string;
  willQuestionEn: string;
  stageMinDays: number;
  stages: Partial<Record<Stage, StageContent>>;
  afterFall: StageContent;
  helpAr: string;
  helpEn: string;
  /** How repentance from a sin in people's rights is made. Optional until every API deploy sends it. */
  peopleRightsRuling?: QuotedRuling;
  /** Its fourth condition alone, word for word: beside «أدّيت ما استطعت من حقه» (owner, 2026-12-22). */
  peopleRightsCondition?: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'>;
  /** Its fourth condition alone, word for word: beside «أدّيت ما استطعت من حقه» (owner, 2026-12-22). */
  peopleRightsCondition?: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'>;
}

export interface CatalogSinProgram {
  sin: string;
  category: SinCategory;
  gradualAllowed: boolean;
  help: boolean;
  gradualStepsAr?: string[];
  gradualStepsEn?: string[];
  actionsAr?: string[];
  actionsEn?: string[];
  alternatives?: string[];
  evidence?: string[];
  lines?: number[];
}

/** One act of «لحظة مجاهدة» (owner round 5, F-09): a short command and the public texts behind it (read by id). */
export interface MomentTool {
  key: string;
  titleAr: string;
  titleEn: string;
  evidence: string[];
}

/** sin-programs.yaml `moment`: acts per sin, the generic acts, and aliases (a sin that takes another's acts). */
export interface MomentTools {
  generic: MomentTool[];
  sins: Record<string, MomentTool[]>;
  aliases?: Record<string, string>;
}

export interface SinProgramsCatalog {
  review: string;
  common: SinProgramsCommon;
  /** How each sin is managed (practice-core `SinTrack`, sin slugs by track). Absent in a catalog served before it. */
  tracks?: Partial<Record<SinTrack, string[]>>;
  programs: CatalogSinProgram[];
  /** Optional until every API deploy sends it; the moment screen then shows its other tools only. */
  moment?: MomentTools;
}

export interface PracticeCatalog {
  occasions: CatalogOccasion[];
  habits: CatalogHabit[];
  /** The lines of a habit and of a periodic act the member wrote himself. Optional until every API deploy sends it. */
  customMakeUp?: Record<'habit' | 'periodic', Pick<HabitMakeUp, 'lineAr' | 'lineEn'>>;
  /** «عودة» after a sin. Optional until every API deploy sends it. */
  sinReturns?: SinReturns;
  sinPrograms: SinProgramsCatalog;
  /** Habit deed → its branches of faith. Optional until every API deploy sends it. */
  deedBranches?: Record<string, number[]>;
  /** Story key → Quote id, or null while not found (the UI hides it). Optional until every API deploy sends it. */
  stories?: Record<string, string | null>;
  /** «لحظة مجاهدة» ids (owner round 3). Optional until every API deploy sends it; the screen hides what is missing. */
  mujahada?: MujahadaCatalog;
}

/** «لحظة مجاهدة» ids in the practice catalog (backend heart-texts.yaml); every text is read by id. */
export interface MujahadaCatalog {
  /** Verse passages on patience and striving: each passage is 1–3 verse ids read together. */
  verses: string[][];
  /** Scholars' sayings (empty while none is published). */
  sayings: string[];
  /** A good deed is written ten times up to seven hundred times (al-Bukhari 6491). */
  multiplierHadith: string | null;
  /** The voluntary prayer sitting has half the reward (al-Bukhari 1115). */
  sittingPrayerHadith: string | null;
  /** Good-deed topic slugs for «أتبِع السيئةَ الحسنة». */
  easyHighReward: string[];
}

export interface CalendarOccasionDto {
  key: string;
  /** Local Gregorian date, YYYY-MM-DD. */
  date: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  basis: Basis;
  hijri: { year: number; month: number; day: number };
}

/** `GET /v1/me/sin-vault` → `vault` (contract §3): ciphertext only, never readable by the server. */
export type RemoteVault = Omit<VaultPayload, 'kdf'> & { kdf: string; updatedAt?: string };

/**
 * `GET /v1/auth/me/export`: user, favorites, settings, plans, logs, relatives, contacts and the vault ciphertext.
 * The app only re-shares it as JSON, so the shape is kept open.
 */
export type AccountExport = Record<string, unknown>;

export type UiLocale = 'ar' | 'en';

/** Picks the Arabic or English field of a catalog entry; falls back to Arabic when English is missing. */
export function pick<K extends string>(
  entry: Partial<Record<`${K}Ar` | `${K}En`, string | undefined>>,
  key: K,
  locale: UiLocale,
): string {
  const ar = entry[`${key}Ar` as `${K}Ar`] ?? '';
  if (locale === 'en') return entry[`${key}En` as `${K}En`] || ar;
  return ar;
}

/** Same for list fields (`actionsAr` / `actionsEn`, …). */
export function pickList(
  ar: string[] | undefined,
  en: string[] | undefined,
  locale: UiLocale,
): string[] {
  if (locale === 'en' && en && en.length > 0) return en;
  return ar ?? [];
}

/** al-Furqan 70, shown with «عودة» after a sin only (never with a missed good deed). */
export const SIN_RETURN_VERSE = '662eb1f1-5e96-45d6-90ad-cf087f94d294';

/** Every evidence id used by the sin programs, sorted and unique. */
export function allSinProgramEvidenceIds(catalog: SinProgramsCatalog): string[] {
  const ids = new Set<string>([SIN_RETURN_VERSE]);
  for (const stage of Object.values(catalog.common.stages)) stage?.evidence?.forEach((id) => ids.add(id));
  catalog.common.afterFall.evidence?.forEach((id) => ids.add(id));
  for (const p of catalog.programs) p.evidence?.forEach((id) => ids.add(id));
  return [...ids].sort();
}
