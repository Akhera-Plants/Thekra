import {
  type DeedWindow,
  HABIT_TRACKS,
  type HabitTrack,
  type HabitMakeUp,
  isOfferedSin,
  isSlotSuitable,
  isValidTime,
  MAX_UNIT_MINUTES,
  PEOPLE_CIRCLES,
  PEOPLE_RIGHT_DEEDS,
  type PeopleCircle,
  STAGE_MIN_DAYS,
  stagesFor,
  validateDeedWindow,
  validateRule,
  type PlanUnit,
  type RakahCount,
  type Rule,
  type SinCategory,
  type SinReturns,
  SIN_TRACKS,
  sinTrackOf,
  type SinTrack,
  type Stage,
} from '@thekra/practice-core';
import { readTaxonomyFile } from '../taxonomy/taxonomy-files.js';
import { listedDeedTopics, topicBranches, topicSide } from '../taxonomy/topic-pairs.js';
import { heartTexts, type MujahadaTexts } from './heart-texts.js';
import { readMakeUp, type CustomMakeUpLines } from './make-up-yaml.js';
import { parseYaml, type YamlMap, type YamlValue } from './practice-yaml.js';

/**
 * The practice catalog: sunnah occasions and habit units
 * (prisma/taxonomy/deed-schedules.yaml) and the sin-leaving programs
 * (prisma/taxonomy/sin-programs.yaml, with the «لحظة مجاهدة» acts per sin under `moment`). Both are reviewer files, embedded in the
 * Vercel bundle like the other taxonomy files (taxonomy-files.ts).
 *
 * Loaded once and validated as a whole: every rule passes practice-core
 * `validateRule`, every deed / sin slug is a taxonomy.yaml topic on the right
 * side, evidence ids are UUIDs, and paired Arabic / English lists have the
 * same length. A file that fails throws, and the unit test that loads the real
 * files fails in CI before it can ship.
 */
export type Basis = 'text' | 'organizational';

export interface Occasion {
  key: string;
  titleAr: string;
  titleEn: string;
  deed: string;
  rule: Rule;
  basis: Basis;
  evidence: string[];
}

/** What one slip of a habit counted by slips is ({@link Habit.slips}). */
export interface HabitSlips {
  ar: string;
  en: string;
  category?: SinCategory;
}

export interface Habit {
  key: string;
  /** `periodic`: a template of «أعمال دورية» (8 periodic acts, not the 3 saplings). Absent: a habit to build. */
  kind?: 'periodic';
  /** A people list: the user adds people with this circle; `defaultRule` is each person's rhythm. */
  people?: PeopleCircle;
  /**
   * How the habit is managed (practice-core `HabitTrack`, owner 2026-12-22, catalog review): «أضف», the edit screens
   * and the reminders read it. A written habit says it in the file (`timed` unless `kind: periodic`); a generated one
   * takes it from `topicTracks` or `chapters`.
   */
  track: HabitTrack;
  /** A chapter (`track: chapter`): the habits its page points to, by key, or {@link SEE_EVENING_REVIEW}. */
  see?: string[];
  /** Reminded before its prayer, not after it (صلاة الجماعة; practice-core `BEFORE_PRAYER_MINUTES`). */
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
  /**
   * About how many seconds one unit takes (owner 2026-12-21): a time estimate only, never a ruling. Seconds because the
   * YAML reader knows whole numbers only; the setup offers it in minutes as the habit's time, to keep or change.
   * Absent: the habit takes no time of its own, or its unit is minutes.
   */
  unitSeconds?: number;
  /**
   * «منهجية الزلّات» (owner 2026-12-21): a habit of leaving a sin, counted by slips at the end of the day (a plan of unit
   * `slips`); what one slip is, and `category` when the sin wrongs people (`haqq_ibad`: its page shows an-Nawawi's
   * words on returning rights). Absent on every other habit.
   */
  slips?: HabitSlips;
  defaultRule: Rule;
  timeHintAr?: string;
  timeHintEn?: string;
  defaultSlots: string[];
  /**
   * When the deed may be done (owner, 2026-11-01): the setup offers only the anchors and times inside it
   * (practice-core `isSlotSuitable`). Absent: any time and any anchor.
   */
  window?: DeedWindow;
  basis: Basis;
  evidence: string[];
  /**
   * A habit made from a good deed's topic (owner round 7): every listed DO topic of taxonomy.yaml without a written
   * habit and not in `notHabits` (deed-schedules.yaml). Named after the topic; once a day, one time, a suggested rhythm,
   * no evidence of its own (the deed's page holds the texts). Absent on the written habits.
   */
  generic?: true;
  /** What becomes of a day that passed without it (makeup.yaml, practice-core `make-up.ts`). A chapter has none. */
  makeup?: HabitMakeUp;
}

export interface ProgramText {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  lines?: number[];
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

export interface SinProgramsCommon {
  willQuestionAr: string;
  willQuestionEn: string;
  stageMinDays: number;
  stages: Record<ServedStage, ProgramText>;
  afterFall: ProgramText;
  helpAr: string;
  helpEn: string;
  /** How repentance from a sin in people's rights is made (owner, round 8: S2). */
  peopleRightsRuling: QuotedRuling;
  /** Its last sentence, word for word: what the member gives back, beside «أدّيت ما استطعت من حقه» (owner, 2026-12-22). */
  peopleRightsCondition: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'>;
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
  /** Habit keys suggested in the «alternatives» stage. */
  alternatives: string[];
  evidence: string[];
  lines?: number[];
}

/** One act of «لحظة مجاهدة» (owner round 5, F-09): a short command tied to public texts (read by id). */
export interface MomentTool {
  key: string;
  titleAr: string;
  titleEn: string;
  evidence: string[];
}

/**
 * «لحظة مجاهدة» per sin (sin-programs.yaml `moment`): the acts for a sin with texts of its own, the generic acts for
 * every other sin, and aliases (a sin that takes another's acts). Served as written; the client resolves an alias.
 */
export interface MomentTools {
  generic: MomentTool[];
  sins: Record<string, MomentTool[]>;
  aliases: Record<string, string>;
}

export interface SinProgramsCatalog {
  review: string;
  common: SinProgramsCommon;
  /** How each sin is managed (practice-core `SinTrack`): sin slugs by track, as written; a sin left out has none. */
  tracks: Partial<Record<SinTrack, string[]>>;
  programs: SinProgramEntry[];
  moment: MomentTools;
}

export interface PracticeCatalog {
  occasions: Occasion[];
  habits: Habit[];
  sinPrograms: SinProgramsCatalog;
  /** The lines of a habit and of a periodic act the member wrote himself (practice-core `defaultMakeUpRule`). */
  customMakeUp: CustomMakeUpLines;
  /** What is offered after a sin (practice-core `returnOffer`). */
  sinReturns: SinReturns;
  /** The deed of each habit → its Shu'ab al-Iman branch numbers (taxonomy.yaml `branches:`), for «أنت تعمل على N شعب». */
  deedBranches: Record<string, number[]>;
  /** Story key → Quote id, or null while not found (heart-texts.yaml `stories:`; the UI hides a null story). */
  stories: Record<string, string | null>;
  /** «لحظة مجاهدة» ids (heart-texts.yaml): verse passages, sayings, two hadith and «أتبِع السيئةَ الحسنة» topics. */
  mujahada: MujahadaTexts;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BASES: readonly Basis[] = ['text', 'organizational'];
const UNITS: readonly PlanUnit[] = ['times', 'count', 'minutes'];
const RAKAH_COUNTS: readonly RakahCount[] = ['pairs', 'odd'];
const CATEGORIES: readonly SinCategory[] = ['haqq_allah', 'haqq_ibad'];
/**
 * «ردّ الحقوق» left the programs in round 8, but app builds from before it still draw it for a people's-rights program
 * and read its text from here, so the catalog keeps serving it until those builds are gone.
 */
const LEGACY_STAGES = ['restore_rights'] as const;
type ServedStage = Stage | (typeof LEGACY_STAGES)[number];
const ALL_STAGES: readonly ServedStage[] = [...new Set([...stagesFor('haqq_allah'), ...stagesFor('haqq_ibad')]), ...LEGACY_STAGES];

/** Unknown fields are an error: a typo must not pass silently. */
function assertKnownFields(map: YamlMap, where: string, allowed: readonly string[]): void {
  const unknown = Object.keys(map).find((key) => !allowed.includes(key));
  if (unknown) throw new Error(`${where}: unknown field "${unknown}"`);
}

/** Typed reads of one YAML mapping. */
class Fields {
  constructor(
    private readonly map: YamlMap,
    private readonly where: string,
    allowed: readonly string[],
  ) {
    assertKnownFields(map, where, allowed);
  }

  fail(message: string): never {
    throw new Error(`${this.where}: ${message}`);
  }

  private has(key: string): boolean {
    return this.map[key] !== undefined && this.map[key] !== null;
  }

  string(key: string): string {
    const value = this.map[key];
    if (typeof value !== 'string' || value.trim() === '') this.fail(`${key} must be a non-empty string`);
    return value;
  }

  optionalString(key: string): string | undefined {
    return this.has(key) ? this.string(key) : undefined;
  }

  integer(key: string, min: number): number {
    const value = this.map[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min) this.fail(`${key} must be an integer ≥ ${min}`);
    return value;
  }

  optionalInteger(key: string, min: number): number | undefined {
    return this.has(key) ? this.integer(key, min) : undefined;
  }


  boolean(key: string): boolean {
    const value = this.map[key];
    if (typeof value !== 'boolean') this.fail(`${key} must be true or false`);
    return value;
  }

  oneOf<T extends string>(key: string, values: readonly T[]): T {
    const value = this.string(key);
    if (!(values as readonly string[]).includes(value)) this.fail(`${key} must be one of ${values.join(', ')}`);
    return value as T;
  }

  strings(key: string, pattern?: RegExp): string[] {
    const value = this.map[key];
    if (!Array.isArray(value) || value.length === 0) this.fail(`${key} must be a non-empty list`);
    return value.map((item, index) => {
      if (typeof item !== 'string' || item.trim() === '') this.fail(`${key}[${index}] must be a non-empty string`);
      if (pattern && !pattern.test(item)) this.fail(`${key}[${index}] "${item}" is not valid`);
      return item;
    });
  }

  /** A list that may be empty (`[]`), each item matching `pattern`. */
  stringsOrEmpty(key: string, pattern?: RegExp): string[] {
    const value = this.map[key];
    if (Array.isArray(value) && value.length === 0) return [];
    return this.strings(key, pattern);
  }

  optionalStrings(key: string, pattern?: RegExp): string[] | undefined {
    return this.has(key) ? this.strings(key, pattern) : undefined;
  }

  optionalIntegers(key: string): number[] | undefined {
    if (!this.has(key)) return undefined;
    const value = this.map[key];
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'number' && Number.isInteger(item) && item > 0)) {
      this.fail(`${key} must be a list of positive integers`);
    }
    return value as number[];
  }

  rule(key: string): Rule {
    const value = this.map[key];
    const error = validateRule(value);
    if (error) this.fail(`${key}: ${error}`);
    return value as unknown as Rule;
  }

  mapping(key: string): YamlMap {
    return asMap(this.map[key], `${this.where}.${key}`);
  }
}

function asMap(value: YamlValue | undefined, where: string): YamlMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${where}: expected a mapping`);
  return value;
}

function asList(value: YamlValue | undefined, where: string): YamlValue[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${where}: expected a non-empty list`);
  return value;
}

function assertTopic(fields: Fields, slug: string, side: 'AVOID' | 'DO'): void {
  const found = topicSide(slug);
  if (found !== side) {
    fields.fail(`"${slug}" is ${found ? `a topic with side ${found}` : 'not a topic'} in taxonomy.yaml; expected side ${side}`);
  }
}

function assertSameLength(fields: Fields, ar: string[] | undefined, en: string[] | undefined, key: string): void {
  if ((ar === undefined) !== (en === undefined)) fields.fail(`${key}Ar and ${key}En must both be present or both absent`);
  if (ar && en && ar.length !== en.length) {
    fields.fail(`${key}Ar has ${ar.length} items but ${key}En has ${en.length} (quote an English item that contains a comma)`);
  }
}

function assertUniqueKeys(items: readonly { key: string }[], where: string): void {
  const seen = new Set<string>();
  for (const { key } of items) {
    if (seen.has(key)) throw new Error(`${where}: duplicate key "${key}"`);
    seen.add(key);
  }
}

function readOccasion(value: YamlValue, where: string): Occasion {
  const f = new Fields(asMap(value, where), where, ['key', 'titleAr', 'titleEn', 'deed', 'rule', 'basis', 'evidence']);
  const occasion: Occasion = {
    key: f.string('key'),
    titleAr: f.string('titleAr'),
    titleEn: f.string('titleEn'),
    deed: f.string('deed'),
    rule: f.rule('rule'),
    basis: f.oneOf('basis', BASES),
    evidence: f.strings('evidence', UUID),
  };
  if (!KEY.test(occasion.key)) f.fail(`key "${occasion.key}" must be kebab-case`);
  assertTopic(f, occasion.deed, 'DO');
  return occasion;
}

const HABIT_FIELDS = [
  'key', 'kind', 'people', 'titleAr', 'titleEn', 'deed', 'unit', 'unitLabelAr', 'unitLabelEn', 'rakah', 'start', 'ceiling', 'defaultRule',
  'timeHintAr', 'timeHintEn', 'defaultSlots', 'window', 'basis', 'evidence', 'unitSeconds', 'track',
];

/** A chapter's pointer to «محاسبة المساء» instead of a habit (محاسبة النفس). */
export const SEE_EVENING_REVIEW = 'evening-review';
/** The tracks a written habit may name (a chapter is never written: it is a generated topic's). */
const WRITTEN_TRACKS: readonly HabitTrack[] = ['timed', 'counted', 'heart'];

/** practice-core's limit on a plan's minutes of one unit, in the catalog's seconds ({@link Habit.unitSeconds}). */
const MAX_UNIT_SECONDS = MAX_UNIT_MINUTES * 60;

function readHabit(value: YamlValue, where: string): Habit {
  const f = new Fields(asMap(value, where), where, HABIT_FIELDS);
  const start = new Fields(f.mapping('start'), `${where}.start`, ['far', 'near']);
  const ceiling = f.optionalInteger('ceiling', 1);
  const unitSeconds = f.optionalInteger('unitSeconds', 1);
  if (unitSeconds !== undefined && unitSeconds > MAX_UNIT_SECONDS) f.fail(`unitSeconds must be at most ${MAX_UNIT_SECONDS}`);
  const rakah = f.optionalString('rakah') !== undefined ? f.oneOf('rakah', RAKAH_COUNTS) : undefined;
  const timeHintAr = f.optionalString('timeHintAr');
  const timeHintEn = f.optionalString('timeHintEn');
  if ((timeHintAr === undefined) !== (timeHintEn === undefined)) f.fail('timeHintAr and timeHintEn go together');
  const kind = f.optionalString('kind') !== undefined ? f.oneOf('kind', ['periodic'] as const) : undefined;
  const people = f.optionalString('people') !== undefined ? f.oneOf('people', PEOPLE_CIRCLES) : undefined;
  if (people !== undefined && kind !== 'periodic') f.fail('people needs kind: periodic');
  const writtenTrack = f.optionalString('track') !== undefined ? f.oneOf('track', WRITTEN_TRACKS) : undefined;
  if (kind === 'periodic' && writtenTrack !== undefined) f.fail('a periodic template takes track: periodic from its kind');
  const track: HabitTrack = kind === 'periodic' ? 'periodic' : (writtenTrack ?? 'timed');
  const rawWindow = (asMap(value, where) as Record<string, YamlValue>)['window'];
  let window: DeedWindow | undefined;
  if (rawWindow !== undefined && rawWindow !== null) {
    const error = validateDeedWindow(rawWindow);
    if (error) f.fail(error);
    window = rawWindow as unknown as DeedWindow;
  }
  // Built in the file's field order; optional fields only when present.
  const habit: Habit = {
    key: f.string('key'),
    ...(kind !== undefined ? { kind } : {}),
    ...(people !== undefined ? { people } : {}),
    track,
    titleAr: f.string('titleAr'),
    titleEn: f.string('titleEn'),
    deed: f.string('deed'),
    unit: f.oneOf('unit', UNITS),
    unitLabelAr: f.string('unitLabelAr'),
    unitLabelEn: f.string('unitLabelEn'),
    ...(rakah !== undefined ? { rakah } : {}),
    start: { far: start.integer('far', 1), near: start.integer('near', 1) },
    ...(ceiling !== undefined ? { ceiling } : {}),
    ...(unitSeconds !== undefined ? { unitSeconds } : {}),
    defaultRule: f.rule('defaultRule'),
    ...(timeHintAr !== undefined && timeHintEn !== undefined ? { timeHintAr, timeHintEn } : {}),
    defaultSlots: f.strings('defaultSlots'),
    ...(window !== undefined ? { window } : {}),
    basis: f.oneOf('basis', BASES),
    // A periodic template may wait for a verified Quote id (`evidence: []`); a habit always has evidence.
    evidence: kind === 'periodic' ? f.stringsOrEmpty('evidence', UUID) : f.strings('evidence', UUID),
  };
  if (!KEY.test(habit.key)) f.fail(`key "${habit.key}" must be kebab-case`);
  if (people !== undefined && !['everyNDays', 'everyNWeeks', 'weekdays'].includes(habit.defaultRule.kind)) {
    f.fail('a people template needs an everyNDays, everyNWeeks or weekdays defaultRule (a person\'s rhythm)');
  }
  if (rakah !== undefined && habit.unit !== 'times') f.fail('rakah needs unit: times');
  if ((track === 'counted' || track === 'heart') && window !== undefined) f.fail(`a ${track} habit has no time, so no window`);
  if (unitSeconds !== undefined && habit.unit === 'minutes') f.fail('a minutes habit has no unitSeconds: its amount is its time');
  if (habit.start.far > habit.start.near) f.fail('start.far must be ≤ start.near');
  if (ceiling !== undefined && ceiling < habit.start.near) f.fail('ceiling must be ≥ start.near');
  const badSlot = habit.defaultSlots.findIndex((slot) => !isValidTime(slot));
  if (badSlot >= 0) f.fail(`defaultSlots[${badSlot}] must be HH:MM`);
  // The suggested times themselves must fit the deed (checked with the default prayer times).
  const outside = habit.defaultSlots.find((slot) => !isSlotSuitable({ time: slot }, habit.window));
  if (outside !== undefined) f.fail(`defaultSlots: ${outside} is outside the deed's window`);
  assertTopic(f, habit.deed, 'DO');
  return habit;
}

function readProgramText(value: YamlValue | undefined, where: string): ProgramText {
  const f = new Fields(asMap(value, where), where, ['titleAr', 'titleEn', 'bodyAr', 'bodyEn', 'lines', 'evidence']);
  const text: ProgramText = {
    titleAr: f.string('titleAr'),
    titleEn: f.string('titleEn'),
    bodyAr: f.string('bodyAr'),
    bodyEn: f.string('bodyEn'),
  };
  const lines = f.optionalIntegers('lines');
  const evidence = f.optionalStrings('evidence', UUID);
  if (lines) text.lines = lines;
  if (evidence) text.evidence = evidence;
  return text;
}

function readQuotedRuling(value: YamlValue | undefined, where: string): QuotedRuling {
  const f = new Fields(asMap(value, where), where, [
    'titleAr', 'titleEn', 'introAr', 'introEn', 'textAr', 'textEn', 'sourceAr', 'sourceEn',
  ]);
  return {
    titleAr: f.string('titleAr'),
    titleEn: f.string('titleEn'),
    introAr: f.string('introAr'),
    introEn: f.string('introEn'),
    textAr: f.string('textAr'),
    textEn: f.string('textEn'),
    sourceAr: f.string('sourceAr'),
    sourceEn: f.string('sourceEn'),
  };
}

/** How the fourth condition of repentance begins in an-Nawawi's text, the last line of `peopleRightsRuling`. */
const FOURTH_CONDITION = { textAr: 'وإن كانت المعصية تتعلق بآدمي', textEn: 'If the sin touches a human being' } as const;

function fourthCondition({ textAr, textEn, sourceAr, sourceEn }: QuotedRuling, where: string): SinProgramsCommon['peopleRightsCondition'] {
  const last = { textAr: textAr.trimEnd().split('\n').at(-1) ?? '', textEn: textEn.trimEnd().split('\n').at(-1) ?? '' };
  if (!last.textAr.startsWith(FOURTH_CONDITION.textAr) || !last.textEn.startsWith(FOURTH_CONDITION.textEn)) {
    throw new Error(`${where}: the last line of textAr and textEn must be the fourth condition of repentance`);
  }
  return { ...last, sourceAr, sourceEn };
}

function readCommon(value: YamlValue | undefined, where: string): SinProgramsCommon {
  const f = new Fields(asMap(value, where), where, [
    'willQuestionAr', 'willQuestionEn', 'stageMinDays', 'stages', 'afterFall', 'helpAr', 'helpEn', 'peopleRightsRuling',
  ]);
  const stagesMap = f.mapping('stages');
  assertKnownFields(stagesMap, `${where}.stages`, ALL_STAGES);
  const missing = ALL_STAGES.find((stage) => !Object.hasOwn(stagesMap, stage));
  if (missing) f.fail(`stages.${missing} is missing`);
  const stages = Object.fromEntries(
    Object.keys(stagesMap).map((stage) => [stage, readProgramText(stagesMap[stage], `${where}.stages.${stage}`)]),
  ) as Record<ServedStage, ProgramText>;
  const peopleRightsRuling = readQuotedRuling(f.mapping('peopleRightsRuling'), `${where}.peopleRightsRuling`);
  const common: SinProgramsCommon = {
    willQuestionAr: f.string('willQuestionAr'),
    willQuestionEn: f.string('willQuestionEn'),
    stageMinDays: f.integer('stageMinDays', 1),
    stages,
    afterFall: readProgramText(f.mapping('afterFall'), `${where}.afterFall`),
    helpAr: f.string('helpAr'),
    helpEn: f.string('helpEn'),
    peopleRightsRuling,
    peopleRightsCondition: fourthCondition(peopleRightsRuling, `${where}.peopleRightsRuling`),
  };
  if (common.stageMinDays !== STAGE_MIN_DAYS) {
    f.fail(`stageMinDays ${common.stageMinDays} differs from practice-core STAGE_MIN_DAYS ${STAGE_MIN_DAYS}`);
  }
  return common;
}

const PROGRAM_FIELDS = [
  'sin', 'category', 'gradualAllowed', 'help', 'gradualStepsAr', 'gradualStepsEn', 'actionsAr', 'actionsEn',
  'alternatives', 'evidence', 'lines',
];

function readProgram(value: YamlValue, where: string, habitKeys: ReadonlySet<string>): SinProgramEntry {
  const f = new Fields(asMap(value, where), where, PROGRAM_FIELDS);
  const gradualStepsAr = f.optionalStrings('gradualStepsAr');
  const gradualStepsEn = f.optionalStrings('gradualStepsEn');
  const lines = f.optionalIntegers('lines');
  const program: SinProgramEntry = {
    sin: f.string('sin'),
    category: f.oneOf('category', CATEGORIES),
    gradualAllowed: f.boolean('gradualAllowed'),
    help: f.boolean('help'),
    ...(gradualStepsAr && gradualStepsEn ? { gradualStepsAr, gradualStepsEn } : {}),
    actionsAr: f.strings('actionsAr'),
    actionsEn: f.strings('actionsEn'),
    alternatives: f.strings('alternatives'),
    evidence: f.strings('evidence', UUID),
    ...(lines ? { lines } : {}),
  };
  assertTopic(f, program.sin, 'AVOID');
  if (gradualStepsAr && !program.gradualAllowed) f.fail('gradualSteps need gradualAllowed: true');
  assertSameLength(f, gradualStepsAr, gradualStepsEn, 'gradualSteps');
  assertSameLength(f, program.actionsAr, program.actionsEn, 'actions');
  const unknown = program.alternatives.find((key) => !habitKeys.has(key));
  if (unknown) f.fail(`alternative "${unknown}" is not a habit key in deed-schedules.yaml`);
  return program;
}

/** At most this many acts for one sin: the moment screen is a short list. */
export const MOMENT_TOOLS_MAX = 5;

function readMomentTools(value: YamlValue | undefined, where: string): MomentTool[] {
  const tools = asList(value, where).map((item, index) => {
    const at = `${where}[${index}]`;
    const f = new Fields(asMap(item, at), at, ['key', 'titleAr', 'titleEn', 'evidence']);
    const tool: MomentTool = { key: f.string('key'), titleAr: f.string('titleAr'), titleEn: f.string('titleEn'), evidence: f.strings('evidence', UUID) };
    if (!KEY.test(tool.key)) f.fail(`key "${tool.key}" must be kebab-case`);
    return tool;
  });
  if (tools.length > MOMENT_TOOLS_MAX) throw new Error(`${where}: at most ${MOMENT_TOOLS_MAX} acts`);
  assertUniqueKeys(tools, where);
  return tools;
}

function readMoment(value: YamlValue | undefined, where: string): MomentTools {
  const raw = asMap(value, where);
  const f = new Fields(raw, where, ['generic', 'sins', 'aliases']);
  const sinsMap = f.mapping('sins');
  const sins: Record<string, MomentTool[]> = {};
  for (const slug of Object.keys(sinsMap)) {
    assertTopic(f, slug, 'AVOID');
    sins[slug] = readMomentTools(sinsMap[slug], `${where}.sins.${slug}`);
  }
  const aliasesMap = raw['aliases'] === undefined || raw['aliases'] === null ? {} : f.mapping('aliases');
  const aliases: Record<string, string> = {};
  for (const [slug, target] of Object.entries(aliasesMap)) {
    assertTopic(f, slug, 'AVOID');
    if (typeof target !== 'string' || !Object.hasOwn(sins, target)) return f.fail(`aliases.${slug} must name a sin listed under sins`);
    if (Object.hasOwn(sins, slug)) f.fail(`aliases.${slug} is also listed under sins`);
    aliases[slug] = target;
  }
  return { generic: readMomentTools(raw['generic'], `${where}.generic`), sins, aliases };
}

/** The habit of a good deed's topic ({@link Habit.generic}): once a day, one time, at 10:00 (owner round 8, W9). */
/** «بعد الفجر» … «بعد العشاء»: the anchors of a habit tied to the five prayers (صلاة الجماعة). */
const FIVE_PRAYER_WINDOW: DeedWindow = {
  from: 'fajr',
  to: 'isha',
  toMinutes: 60,
  anchors: ['after-fajr', 'after-dhuhr', 'after-asr', 'after-maghrib', 'after-isha'],
};

/** A generated habit's shape: its track and, from `topicUnits`, a measure other than «مرة» (owner 2026-12-22). */
interface TopicShape {
  track: HabitTrack;
  see?: string[];
  unit?: TopicUnit;
}

/**
 * A generated habit. Once a day it is «مرة» with a ceiling of one (no «زِد خطوة» on the sincerity of a day); a habit
 * with no time (`counted`, `heart`) and one counted by slips are reminded at the end of the day, never at 10:00.
 */
function topicHabit(topic: { slug: string; ar: string; en: string }, unitSeconds: number | undefined, slips: HabitSlips | undefined, shape: TopicShape): Habit {
  const measure = shape.unit;
  const timeless = shape.track === 'counted' || shape.track === 'heart';
  return {
    key: `deed-${topic.slug}`,
    track: shape.track,
    ...(shape.see !== undefined ? { see: shape.see } : {}),
    ...(measure?.beforePrayer ? { beforePrayer: true as const } : {}),
    titleAr: topic.ar,
    titleEn: topic.en,
    deed: topic.slug,
    unit: measure?.unit ?? 'times',
    unitLabelAr: measure?.ar ?? 'مرة',
    unitLabelEn: measure?.en ?? 'time',
    start: { far: measure?.far ?? 1, near: measure?.near ?? 1 },
    ...(measure === undefined ? { ceiling: 1 } : measure.ceiling !== undefined ? { ceiling: measure.ceiling } : {}),
    ...(unitSeconds !== undefined ? { unitSeconds } : {}),
    ...(slips ? { slips } : {}),
    defaultRule: { kind: 'daily' },
    defaultSlots: [measure?.beforePrayer ? '12:00' : slips || timeless ? '21:00' : '10:00'],
    ...(measure?.beforePrayer ? { window: FIVE_PRAYER_WINDOW } : {}),
    basis: 'organizational',
    evidence: [],
    generic: true,
  };
}

/** `notHabits`: DO topics, once each, none of them the deed of a written habit (that would be a contradiction). */
function readNotHabits(value: YamlValue | undefined, written: readonly Habit[]): Set<string> {
  const where = 'deed-schedules.yaml notHabits';
  const slugs = asList(value, where).map((item, index) => {
    if (typeof item !== 'string' || !KEY.test(item)) throw new Error(`${where}[${index}] must be a topic slug`);
    return item;
  });
  for (const slug of slugs) {
    if (topicSide(slug) !== 'DO') throw new Error(`${where}: "${slug}" is not a DO topic in taxonomy.yaml`);
    if (written.some((habit) => habit.deed === slug)) throw new Error(`${where}: "${slug}" has a habit in habits`);
  }
  assertUniqueKeys(slugs.map((key) => ({ key })), where);
  return new Set(slugs);
}

/**
 * `topicSeconds`: the {@link Habit.unitSeconds} of a generated habit ({@link topicHabit}) by topic slug; only topics
 * that have one. A topic left out takes no time of its own (a manner carried through the day).
 */
function readTopicSeconds(value: YamlValue | undefined, generated: ReadonlySet<string>): Map<string, number> {
  const where = 'deed-schedules.yaml topicSeconds';
  const out = new Map<string, number>();
  if (value === undefined || value === null) return out;
  for (const [slug, seconds] of Object.entries(asMap(value, where))) {
    if (!generated.has(slug)) throw new Error(`${where}: "${slug}" is not the topic of a generated habit`);
    if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1 || seconds > MAX_UNIT_SECONDS) {
      throw new Error(`${where}.${slug} must be a whole number of seconds from 1 to ${MAX_UNIT_SECONDS}`);
    }
    out.set(slug, seconds);
  }
  return out;
}

/** `topicUnits`: a generated habit measured otherwise than «مرة» (owner 2026-12-22, catalog review). */
interface TopicUnit {
  unit: PlanUnit;
  ar: string;
  en: string;
  far: number;
  near: number;
  ceiling?: number;
  beforePrayer?: true;
}

function readTopicUnits(value: YamlValue | undefined, generated: ReadonlySet<string>): Map<string, TopicUnit> {
  const where = 'deed-schedules.yaml topicUnits';
  const out = new Map<string, TopicUnit>();
  if (value === undefined || value === null) return out;
  for (const [slug, raw] of Object.entries(asMap(value, where))) {
    if (!generated.has(slug)) throw new Error(`${where}: "${slug}" is not the topic of a generated habit`);
    const f = new Fields(asMap(raw, `${where}.${slug}`), `${where}.${slug}`, ['unit', 'ar', 'en', 'far', 'near', 'ceiling', 'beforePrayer']);
    const ceiling = f.optionalInteger('ceiling', 1);
    const beforePrayer = (asMap(raw, `${where}.${slug}`) as Record<string, YamlValue>)['beforePrayer'] !== undefined && f.boolean('beforePrayer');
    const unit: TopicUnit = {
      unit: f.oneOf('unit', UNITS),
      ar: f.string('ar'),
      en: f.string('en'),
      far: f.integer('far', 1),
      near: f.integer('near', 1),
      ...(ceiling !== undefined ? { ceiling } : {}),
      ...(beforePrayer ? { beforePrayer: true as const } : {}),
    };
    if (unit.far > unit.near) f.fail('far must be ≤ near');
    if (ceiling !== undefined && ceiling < unit.near) f.fail('ceiling must be ≥ near');
    out.set(slug, unit);
  }
  return out;
}

/**
 * `topicTracks` and `chapters`: the track of every generated habit (practice-core `HabitTrack`). Each generated topic is
 * named once, so a new good deed cannot become a habit before its kind is decided. A chapter lists the habit keys its
 * page points to (or {@link SEE_EVENING_REVIEW}); the keys are checked once all habits are known.
 */
function readTopicTracks(tracksValue: YamlValue | undefined, chaptersValue: YamlValue | undefined, generated: ReadonlySet<string>): Map<string, TopicShape> {
  const out = new Map<string, TopicShape>();
  const name = (slug: string, shape: TopicShape, where: string) => {
    if (!generated.has(slug)) throw new Error(`${where}: "${slug}" is not the topic of a generated habit`);
    if (out.has(slug)) throw new Error(`${where}: "${slug}" is named twice`);
    out.set(slug, shape);
  };
  const where = 'deed-schedules.yaml topicTracks';
  for (const [track, list] of Object.entries(asMap(tracksValue, where))) {
    if (!(['timed', 'counted', 'heart'] as readonly string[]).includes(track)) throw new Error(`${where}: "${track}" is not timed, counted or heart`);
    for (const slug of asList(list, `${where}.${track}`)) {
      if (typeof slug !== 'string') throw new Error(`${where}.${track} must list topic slugs`);
      name(slug, { track: track as HabitTrack }, `${where}.${track}`);
    }
  }
  const chaptersWhere = 'deed-schedules.yaml chapters';
  for (const [slug, see] of Object.entries(asMap(chaptersValue, chaptersWhere))) {
    const keys = see === null || (Array.isArray(see) && see.length === 0) ? [] : asList(see, `${chaptersWhere}.${slug}`);
    if (!keys.every((key): key is string => typeof key === 'string')) throw new Error(`${chaptersWhere}.${slug} must list habit keys`);
    name(slug, { track: 'chapter', see: keys }, chaptersWhere);
  }
  const unnamed = [...generated].filter((slug) => !out.has(slug));
  if (unnamed.length > 0) throw new Error(`${where}: no track for ${unnamed.join(', ')}`);
  return out;
}

/** `topicSlips`: the generated habits counted by slips ({@link Habit.slips}), by topic slug. */
function readTopicSlips(value: YamlValue | undefined, generated: ReadonlySet<string>): Map<string, HabitSlips> {
  const where = 'deed-schedules.yaml topicSlips';
  const out = new Map<string, HabitSlips>();
  if (value === undefined || value === null) return out;
  for (const [slug, raw] of Object.entries(asMap(value, where))) {
    if (!generated.has(slug)) throw new Error(`${where}: "${slug}" is not the topic of a generated habit`);
    const names = asMap(raw, `${where}.${slug}`);
    const { ar, en, category } = names;
    if (typeof ar !== 'string' || ar.length === 0 || typeof en !== 'string' || en.length === 0) throw new Error(`${where}.${slug} needs ar and en`);
    if (category !== undefined && !(CATEGORIES as readonly unknown[]).includes(category)) {
      throw new Error(`${where}.${slug}.category must be one of ${CATEGORIES.join(', ')}`);
    }
    if ((category === 'haqq_ibad') !== PEOPLE_RIGHT_DEEDS.includes(slug)) {
      throw new Error(`${where}.${slug}: category haqq_ibad and practice-core PEOPLE_RIGHT_DEEDS must name the same habits`);
    }
    out.set(slug, { ar, en, ...(category !== undefined ? { category: category as SinCategory } : {}) });
  }
  return out;
}

/** `tracks` of sin-programs.yaml: AVOID topics, each named once, under a practice-core `SinTrack`. */
function readSinTracks(value: YamlValue | undefined): Partial<Record<SinTrack, string[]>> {
  const where = 'sin-programs.yaml tracks';
  const out: Partial<Record<SinTrack, string[]>> = {};
  const seen = new Set<string>();
  for (const [track, list] of Object.entries(asMap(value, where))) {
    if (!(SIN_TRACKS as readonly string[]).includes(track)) throw new Error(`${where}: "${track}" is not one of ${SIN_TRACKS.join(', ')}`);
    const slugs = asList(list, `${where}.${track}`).map((slug) => {
      if (typeof slug !== 'string' || topicSide(slug) !== 'AVOID') throw new Error(`${where}.${track}: "${String(slug)}" is not an AVOID topic`);
      if (seen.has(slug)) throw new Error(`${where}: "${slug}" is named twice`);
      seen.add(slug);
      return slug;
    });
    out[track as SinTrack] = slugs;
  }
  return out;
}

/** A chapter points to habits that exist and may be added (never to another chapter). */
function assertChapterPointers(habits: readonly Habit[]): void {
  const offered = new Set(habits.filter((habit) => habit.track !== 'chapter').map((habit) => habit.key));
  for (const habit of habits) {
    const bad = habit.see?.find((key) => key !== SEE_EVENING_REVIEW && !offered.has(key));
    if (bad !== undefined) throw new Error(`deed-schedules.yaml chapters.${habit.deed}: "${bad}" is not a habit that can be added`);
  }
}

/** Parses and validates the three files. Throws a message naming the file and entry on any problem. */
export function buildPracticeCatalog(schedulesText: string, programsText: string, makeUpText: string): PracticeCatalog {
  const schedules = asMap(parseYaml(schedulesText, 'deed-schedules.yaml'), 'deed-schedules.yaml');
  assertKnownFields(schedules, 'deed-schedules.yaml', ['occasions', 'habits', 'notHabits', 'topicSeconds', 'topicSlips', 'topicTracks', 'chapters', 'topicUnits']);
  const occasions = asList(schedules['occasions'], 'deed-schedules.yaml occasions').map((item, index) =>
    readOccasion(item, `deed-schedules.yaml occasions[${index}]`),
  );
  const written = asList(schedules['habits'], 'deed-schedules.yaml habits').map((item, index) =>
    readHabit(item, `deed-schedules.yaml habits[${index}]`),
  );
  const notHabits = readNotHabits(schedules['notHabits'], written);
  const writtenDeeds = new Set(written.map((habit) => habit.deed));
  const generated = listedDeedTopics().filter((topic) => !writtenDeeds.has(topic.slug) && !notHabits.has(topic.slug));
  const generatedSlugs = new Set(generated.map((topic) => topic.slug));
  const topicSeconds = readTopicSeconds(schedules['topicSeconds'], generatedSlugs);
  const topicSlips = readTopicSlips(schedules['topicSlips'], generatedSlugs);
  const topicUnits = readTopicUnits(schedules['topicUnits'], generatedSlugs);
  const shapes = readTopicTracks(schedules['topicTracks'], schedules['chapters'], generatedSlugs);
  const habits = [
    ...written,
    ...generated.map((topic) => {
      const shape = shapes.get(topic.slug) as TopicShape;
      const unit = topicUnits.get(topic.slug);
      return topicHabit(topic, topicSeconds.get(topic.slug), topicSlips.get(topic.slug), unit ? { ...shape, unit } : shape);
    }),
  ];
  assertUniqueKeys(occasions, 'deed-schedules.yaml occasions');
  assertUniqueKeys(habits, 'deed-schedules.yaml habits');
  assertChapterPointers(habits);
  const makeUp = readMakeUp(makeUpText, habits);
  const circles = habits.flatMap((habit) => (habit.people ? [habit.people] : []));
  const twice = circles.find((circle, index) => circles.indexOf(circle) !== index);
  if (twice) throw new Error(`deed-schedules.yaml habits: two people templates for circle "${twice}"`);

  const programsFile = asMap(parseYaml(programsText, 'sin-programs.yaml'), 'sin-programs.yaml');
  const top = new Fields(programsFile, 'sin-programs.yaml', ['review', 'common', 'tracks', 'programs', 'moment']);
  const habitKeys = new Set(habits.map((habit) => habit.key));
  const programs = asList(programsFile['programs'], 'sin-programs.yaml programs').map((item, index) =>
    readProgram(item, `sin-programs.yaml programs[${index}]`, habitKeys),
  );
  assertUniqueKeys(programs.map((program) => ({ key: program.sin })), 'sin-programs.yaml programs');

  const deedBranches: Record<string, number[]> = {};
  for (const habit of habits) {
    const branches = topicBranches(habit.deed);
    if (branches.length > 0) deedBranches[habit.deed] = [...branches];
  }

  return {
    occasions,
    habits: habits.map((habit) => {
      const makeup = makeUp.habits.get(habit.key);
      return makeup ? { ...habit, makeup } : habit;
    }),
    customMakeUp: makeUp.custom,
    sinReturns: makeUp.returns,
    sinPrograms: {
      review: top.string('review'),
      common: readCommon(programsFile['common'], 'sin-programs.yaml common'),
      tracks: readSinTracks(programsFile['tracks']),
      programs,
      moment: readMoment(programsFile['moment'], 'sin-programs.yaml moment'),
    },
    deedBranches,
    stories: { ...heartTexts().stories },
    mujahada: mujahadaCopy(heartTexts().mujahada),
  };
}

function mujahadaCopy(m: MujahadaTexts): MujahadaTexts {
  return {
    verses: m.verses.map((passage) => [...passage]),
    sayings: [...m.sayings],
    multiplierHadith: m.multiplierHadith,
    sittingPrayerHadith: m.sittingPrayerHadith,
    easyHighReward: [...m.easyHighReward],
  };
}

let cached: PracticeCatalog | null = null;

/** The validated catalog from the embedded reviewer files (cached after the first call). */
export function practiceCatalog(): PracticeCatalog {
  cached ??= buildPracticeCatalog(readTaxonomyFile('deed-schedules.yaml'), readTaxonomyFile('sin-programs.yaml'), readTaxonomyFile('makeup.yaml'));
  return cached;
}

/** Habits and occasions that lead to one good deed's page. */
export function scheduleForDeed(slug: string): { habits: Habit[]; occasions: Occasion[] } {
  const { habits, occasions } = practiceCatalog();
  return {
    habits: habits.filter((habit) => habit.deed === slug),
    occasions: occasions.filter((occasion) => occasion.deed === slug),
  };
}

/** Whether a sin has a leaving program, and its category. Nothing else about the program is exposed here. */
/**
 * «تخفَّف من ذنب» (owner, 2026-11-01): every sin can start a program, but a matter of belief or an addiction (2026-12-22). A sin with a written program keeps its category
 * and details; any other sin starts the common five stages, and `category: null` means the visitor answers «هل فيها حقٌّ
 * لأحد من الناس؟» when choosing (practice-core `genericProgramEntry`). Callers pass AVOID topics only.
 */
export function programForSin(slug: string): { available: boolean; category: SinCategory | null } {
  const { programs, tracks } = practiceCatalog().sinPrograms;
  const program = programs.find((entry) => entry.sin === slug);
  // A matter of belief or an addiction is not offered as a program (catalog review, owner 2026-12-22).
  return { available: isOfferedSin(sinTrackOf(tracks, slug)), category: program ? program.category : null };
}
