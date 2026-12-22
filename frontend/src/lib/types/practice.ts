/**
 * Practice API shapes: `GET /v1/practice/catalog`, `GET /v1/calendar/occasions`.
 * The catalog objects mirror backend/prisma/taxonomy/deed-schedules.yaml and sin-programs.yaml field for field.
 */
import type { DeedWindow, HabitMakeUp, HabitTrack, SinReturns, SinTrack, HijriDate, PeopleCircle, PlanUnit, RakahCount, Rule, SinCategory, Stage } from '@thekra/practice-core';

export type ScheduleBasis = 'text' | 'organizational';

export interface PracticeOccasion {
  key: string;
  titleAr: string;
  titleEn: string;
  /** GoodDeed slug: the occasion links to `/good-deeds/<deed>`. */
  deed: string;
  rule: Rule;
  basis: ScheduleBasis;
  evidence: string[];
}

export interface PracticeHabit {
  key: string;
  /** `periodic`: a template of «أعمال دورية» (counts toward the 8 periodic acts, not the 3 saplings). */
  kind?: 'periodic';
  /** A people list: people are added on the kinship page with this circle; `defaultRule` is each person's rhythm. */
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
  /** When the deed may be done (prayer times + minutes) and the anchors that suit it; absent = any time. */
  window?: DeedWindow;
  basis: ScheduleBasis;
  evidence: string[];
  /** A habit made from a good deed's topic (owner round 7): once a day, no evidence of its own. Absent on written ones. */
  generic?: true;
  /**
   * «منهجية الزلّات»: a habit of leaving a sin, counted by slips at the end of the day; what one slip is, and `haqq_ibad`
   * when the sin wrongs people (never measured by a number: practice-core `isPeopleRight`).
   */
  slips?: { ar: string; en: string; category?: SinCategory };
  /** What becomes of its day that passed without it (practice-core `make-up.ts`). Absent in a catalog served before it. */
  makeup?: HabitMakeUp;
}

/** What is said of a missed habit the member wrote himself. */
export interface MakeUpLine {
  lineAr: string;
  lineEn: string;
}

export interface SinStageContent {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  evidence?: string[];
}

/** A scholar's statement quoted word for word (`textAr`), with its source, after our own intro line. */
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

export interface SinProgramCommon {
  willQuestionAr: string;
  willQuestionEn: string;
  stageMinDays: number;
  stages: Record<Stage, SinStageContent>;
  afterFall: SinStageContent;
  helpAr: string;
  helpEn: string;
  /** How repentance from a sin in people's rights is made (owner, round 8: S2). Absent from an older API: hidden. */
  peopleRightsRuling?: QuotedRuling;
  /** Its fourth condition alone, word for word: beside «أدّيت ما استطعت من حقه» (owner, 2026-12-22). */
  peopleRightsCondition?: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'>;
}

/** One act of «لحظة مجاهدة» (owner round 5, F-09): a short command tied to public texts (read by id). */
export interface MomentTool {
  key: string;
  titleAr: string;
  titleEn: string;
  evidence: string[];
}

/**
 * «لحظة مجاهدة» per sin: the acts of a sin with texts of its own, the generic acts for every other sin, and aliases (a
 * sin that takes another's acts). Mirrors backend `MomentTools` (backend/src/modules/practice/practice-catalog.ts).
 */
export interface MomentTools {
  generic: MomentTool[];
  sins: Record<string, MomentTool[]>;
  aliases?: Record<string, string>;
}

export interface SinProgramEntry {
  sin: string;
  category: SinCategory;
  gradualAllowed: boolean;
  help: boolean;
  gradualStepsAr?: string[];
  gradualStepsEn?: string[];
  actionsAr: string[];
  actionsEn: string[];
  /** Habit keys from `habits`. */
  alternatives: string[];
  evidence: string[];
}

export interface PracticeCatalog {
  occasions: PracticeOccasion[];
  habits: PracticeHabit[];
  sinPrograms: {
    review: string;
    common: SinProgramCommon;
    /** How each sin is managed (practice-core `SinTrack`, sin slugs by track). Absent in a catalog served before it. */
    tracks?: Partial<Record<SinTrack, string[]>>;
    programs: SinProgramEntry[];
    /** «لحظة مجاهدة» acts per sin (sin-programs.yaml `moment`). Optional until every API deploy sends it. */
    moment?: MomentTools;
  };
  /** The words for a missed habit, or periodic act, of the member's own. Optional until every API deploy sends it. */
  customMakeUp?: { habit: MakeUpLine; periodic: MakeUpLine };
  /** The good deeds offered after a sin (practice-core `returnOffer`). Optional until every API deploy sends it. */
  sinReturns?: SinReturns;
  /** Habit deed → its branches of faith. Optional until every API deploy sends it. */
  deedBranches?: Record<string, number[]>;
  /** Story key → Quote id, or null while not found (the UI hides it). Optional until every API deploy sends it. */
  stories?: Record<string, string | null>;
  /** «لحظة مجاهدة» texts by Quote id (heart-texts.yaml). Optional until every API deploy sends it. */
  mujahada?: MujahadaTexts;
}

/**
 * «لحظة مجاهدة» (was «لحظة ضعف»): every id is a public Quote id, read by id; an empty list or null hides that part.
 * Mirrors backend `MujahadaTexts` (backend/src/modules/practice/heart-texts.ts).
 */
export interface MujahadaTexts {
  /** Quran passages on patience and striving: each passage is 1–3 consecutive verse ids shown together. */
  verses: string[][];
  /** Scholars' sayings on patience (empty while none qualifies). */
  sayings: string[];
  /** A good deed is written ten times up to seven hundred times. */
  multiplierHadith: string | null;
  /** The voluntary prayer sitting has half the reward of standing. */
  sittingPrayerHadith: string | null;
  /** Good-deed topic slugs (`/good-deeds/<slug>`): easy deeds with a great reward («أتبِع السيئةَ الحسنة»). */
  easyHighReward: string[];
}

/** One dated occurrence, as `GET /v1/calendar/occasions` returns it (or as computed on the device). */
export interface OccasionDate {
  key: string;
  /** Local `YYYY-MM-DD`. */
  date: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  basis: ScheduleBasis;
  hijri: HijriDate | null;
}

export interface OccasionsQuery {
  from: string;
  to: string;
  hijriOffset: number;
}
