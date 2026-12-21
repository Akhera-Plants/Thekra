/**
 * The numbers of «منهجية الزلّات» (owner 2026-12-21; the rules are in `habit-method.ts`). The defaults live here; the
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
});

type IntKey = Exclude<keyof MethodConfig, 'milestones' | 'reduceMin' | 'reduceMax'>;

/** The whole-number fields and the range each may take. */
const INT_RANGES: Readonly<Record<IntKey, readonly [number, number]>> = {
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
};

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
  for (const [key, range] of Object.entries(INT_RANGES)) {
    if (!inRange(raw[key], range)) return `${key} must be a whole number ${range[0]}–${range[1]}`;
  }
  if (!isShare(raw.reduceMin) || !isShare(raw.reduceMax) || raw.reduceMin > raw.reduceMax) return 'reduceMin and reduceMax must be shares 0–1, min not above max';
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
  for (const [key, range] of Object.entries(INT_RANGES) as [IntKey, readonly [number, number]][]) {
    if (inRange(raw[key], range)) out[key] = raw[key] as number;
  }
  if (isShare(raw.reduceMin) && isShare(raw.reduceMax) && raw.reduceMin <= raw.reduceMax) {
    out.reduceMin = raw.reduceMin;
    out.reduceMax = raw.reduceMax;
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
