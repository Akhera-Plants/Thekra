/**
 * The numbers of the habits: «منهجية الزلّات» (owner 2026-12-21; `habit-method.ts`) and, since 2026-12-22, every other
 * share and length of time the rules of the habits use. The defaults live here; the
 * owner changes them from the server (`GET /v1/practice/method`) without a new app release: each client passes what the
 * server sent to {@link setMethodConfig} once it arrives, and every rule reads {@link methodConfig}. A missing or wrong
 * field keeps its default, so an older or broken server answer never stops a habit.
 */

export interface MethodConfig {
  /** Performed days of the milestones, ascending: «سلوك» (30), «عادة» (70), then «جاوزت التسعين» (90). */
  milestones: readonly number[];
  /** Days of one window of slips, counted from the run's first day (1–30, 31–60…). */
  windowDays: number;
  /** Slip days a run's first window holds before a relapse (70% kept of 30: 9); one more is a relapse. */
  firstWindowSlips: number;
  /** Slip days every later window holds before a relapse. */
  windowSlips: number;
  /** Slip days in a row that make a relapse. */
  consecutiveSlips: number;
  /** Days a past day can still be entered («املأ الأيام الفائتة»); after them an empty day is a slip. */
  graceDays: number;
  /** «القدر الأدنى» days in a window above which the member is told, gently, that a smaller amount may suit him. */
  minimumDaysNotice: number;
  /** The cut offered after a relapse: from this share… */
  reduceMin: number;
  /** …to this share of the amount (50–80%). */
  reduceMax: number;
  /** Acts of worship at a time, then the raised limit once one of them reaches the first milestone. */
  worshipLimit: number;
  worshipLimitRaised: number;
  /** Daily sin habits at a time, then the raised limit once all of them reach the first milestone. */
  sinLimit: number;
  sinLimitRaised: number;
  /** Days after its own in which a habit the member wrote can still be done (`make-up.ts`). */
  makeUpDays: number;
  /** Days after two missed days in a row during which a good deed is offered (`makeUpOffer`). */
  makeUpOfferDays: number;
  /** Full days «نسبة الالتزام» is measured over. */
  commitmentDays: number;
  /** «عملك المعتاد يُكتب لك» needs a commitment above this share. */
  usualDeedShare: number;
  /** The words for a month (`adherenceBand`): at or above this share «excellent»… */
  excellentShare: number;
  /** …at or above this one «good»… */
  goodShare: number;
  /** …and in a habit's first {@link earlyDays} days this one is enough for «good». */
  earlyGoodShare: number;
  earlyDays: number;
  /** Congratulations on a milestone stay this many days. */
  newsDays: number;
  /** Days in the archive after which a restored habit counts from the start. */
  archiveResetDays: number;
  /** Habits without the method (they came before it): kept days after which one leaves the limit. */
  habitSettleDays: number;
  /** Days an amount is held before a step up… */
  holdDays: number;
  /** …with at least this share of them kept. */
  increaseShare: number;
  /** The share of the first {@link holdDays} days that passes «أصعب فترة». */
  hardestShare: number;
  /** Asked days with nothing logged that stop a habit… */
  relapseDays: number;
  /** …and the share of its amount offered to come back with. */
  relapseShare: number;
  /** «راسخة» is offered from this age in days… */
  graduationDays: number;
  /** …when this share… */
  graduationShare: number;
  /** …of the last days, this many, was kept. */
  graduationWindowDays: number;
}

export const DEFAULT_METHOD_CONFIG: Readonly<MethodConfig> = Object.freeze({
  milestones: Object.freeze([30, 70, 90]),
  windowDays: 30,
  firstWindowSlips: 9,
  windowSlips: 7,
  consecutiveSlips: 3,
  graceDays: 7,
  minimumDaysNotice: 10,
  reduceMin: 0.5,
  reduceMax: 0.8,
  worshipLimit: 3,
  worshipLimitRaised: 4,
  sinLimit: 3,
  sinLimitRaised: 4,
  makeUpDays: 1,
  makeUpOfferDays: 3,
  commitmentDays: 30,
  usualDeedShare: 0.6,
  excellentShare: 0.75,
  goodShare: 0.5,
  earlyGoodShare: 0.4,
  earlyDays: 60,
  newsDays: 7,
  archiveResetDays: 3,
  habitSettleDays: 90,
  holdDays: 28,
  increaseShare: 0.75,
  hardestShare: 0.5,
  relapseDays: 7,
  relapseShare: 0.4,
  graduationDays: 66,
  graduationShare: 0.7,
  graduationWindowDays: 30,
});

/** The shares (0–1, neither end). */
export const METHOD_SHARE_KEYS = [
  'reduceMin',
  'reduceMax',
  'usualDeedShare',
  'excellentShare',
  'goodShare',
  'earlyGoodShare',
  'increaseShare',
  'hardestShare',
  'relapseShare',
  'graduationShare',
] as const;
export type MethodShareKey = (typeof METHOD_SHARE_KEYS)[number];

export type MethodCountKey = Exclude<keyof MethodConfig, 'milestones' | MethodShareKey>;

/** The whole-number fields and the range each may take. */
export const METHOD_COUNT_RANGES: Readonly<Record<MethodCountKey, readonly [number, number]>> = {
  windowDays: [7, 120],
  firstWindowSlips: [0, 120],
  windowSlips: [0, 120],
  consecutiveSlips: [1, 30],
  graceDays: [1, 30],
  minimumDaysNotice: [1, 120],
  worshipLimit: [1, 20],
  worshipLimitRaised: [1, 20],
  sinLimit: [1, 20],
  sinLimitRaised: [1, 20],
  makeUpDays: [1, 30],
  makeUpOfferDays: [1, 30],
  commitmentDays: [7, 120],
  earlyDays: [0, 365],
  newsDays: [1, 60],
  archiveResetDays: [0, 365],
  habitSettleDays: [7, 1000],
  holdDays: [7, 120],
  relapseDays: [2, 60],
  graduationDays: [7, 1000],
  graduationWindowDays: [7, 120],
};

/** Shares in the order they may not cross: each at most the one after it. */
const SHARE_ORDER: readonly (readonly MethodShareKey[])[] = [
  ['reduceMin', 'reduceMax'],
  ['earlyGoodShare', 'goodShare', 'excellentShare'],
];
const isAscending = (raw: Readonly<Record<string, unknown>>, keys: readonly MethodShareKey[]): boolean =>
  keys.every((key, i) => i === 0 || (raw[keys[i - 1] as string] as number) <= (raw[key] as number));

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const inRange = (v: unknown, [lo, hi]: readonly [number, number]): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isShare = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1;

function validMilestones(v: unknown): v is number[] {
  return Array.isArray(v) && v.length === 3 && v.every((n, i) => inRange(n, [1, 1000]) && (i === 0 || n > (v[i - 1] as number)));
}

/** Returns an English error message for a whole config (the owner's form), or `null`. */
export function validateMethodConfig(raw: unknown): string | null {
  if (!isRecord(raw)) return 'config must be an object';
  if (!validMilestones(raw.milestones)) return 'milestones must be three ascending whole numbers 1–1000';
  for (const [key, range] of Object.entries(METHOD_COUNT_RANGES)) {
    if (!inRange(raw[key], range)) return `${key} must be a whole number ${range[0]}–${range[1]}`;
  }
  for (const key of METHOD_SHARE_KEYS) if (!isShare(raw[key])) return `${key} must be a share between 0 and 1`;
  const crossed = SHARE_ORDER.find((keys) => !isAscending(raw, keys));
  if (crossed) return `${crossed.join(', ')} must not go down`;
  if ((raw.worshipLimitRaised as number) < (raw.worshipLimit as number) || (raw.sinLimitRaised as number) < (raw.sinLimit as number)) {
    return 'a raised limit must not be below its limit';
  }
  return null;
}

/** A config from any input: each valid field taken, every other field its default. Never throws. */
export function parseMethodConfig(raw: unknown): MethodConfig {
  const out: MethodConfig = { ...DEFAULT_METHOD_CONFIG, milestones: [...DEFAULT_METHOD_CONFIG.milestones] };
  if (!isRecord(raw)) return out;
  if (validMilestones(raw.milestones)) out.milestones = [...raw.milestones];
  for (const [key, range] of Object.entries(METHOD_COUNT_RANGES) as [MethodCountKey, readonly [number, number]][]) {
    if (inRange(raw[key], range)) out[key] = raw[key] as number;
  }
  for (const key of METHOD_SHARE_KEYS) if (isShare(raw[key])) out[key] = raw[key];
  // Shares that crossed are all taken from the defaults.
  for (const keys of SHARE_ORDER) {
    if (!isAscending({ ...out }, keys)) for (const key of keys) out[key] = DEFAULT_METHOD_CONFIG[key];
  }
  out.worshipLimitRaised = Math.max(out.worshipLimit, out.worshipLimitRaised);
  out.sinLimitRaised = Math.max(out.sinLimit, out.sinLimitRaised);
  return out;
}

let active: MethodConfig = parseMethodConfig(undefined);

/** The numbers every rule reads: the server's once {@link setMethodConfig} ran, else the defaults. */
export function methodConfig(): MethodConfig {
  return active;
}

/** Takes the server's answer (any shape: invalid fields keep their defaults) and returns what is now in force. */
export function setMethodConfig(raw: unknown): MethodConfig {
  active = parseMethodConfig(raw);
  return active;
}

/** The first milestone («سلوك»): it opens a step up, the fourth act of worship and the fourth sin. */
export function firstMilestone(config: MethodConfig = active): number {
  return config.milestones[0] as number;
}

/** The last milestone: past it a habit no longer holds a place in the limits. */
export function lastMilestone(config: MethodConfig = active): number {
  return config.milestones[config.milestones.length - 1] as number;
}
