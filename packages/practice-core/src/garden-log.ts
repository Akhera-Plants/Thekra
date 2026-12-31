/**
 * «سجلّي» as a garden (owner request, 2026-12-19): every habit kept on a day is a flower, and every day held in a
 * «تخفَّف» program is a flower too. Pure: it reads the store and returns, per bed, the days that flowered.
 *
 * - A habit flowers on a day logged with any amount (`dayLogState` done or partial: «أي قدر يُحسب»). Every flower has
 *   one size: doing more than is asked never draws a bigger one («أدومها وإن قلّ», owner round 10).
 * - A program flowers on a day marked «ثبتّ» or «ضعفت ولم أقع»: both are days the sin was left. A day of «زلّت قدمي
 *   ثم تبت» and a day without a check-in add nothing, and nothing marks them (no failure mark, roadmap wording rule).
 * - Periodic acts stay out, as in the week table (they are reminders, not habits).
 *
 * The program beds carry the sin slug for the one place that may name it (the flower's sheet, after the member opens it
 * on purpose). Like the rest of a program, the result never leaves the device (sin-program.ts).
 */
import { dayLogState, type DayLogState } from './day-log.js';
import { eachDay, maxDate, minDate, type LocalDate } from './dates.js';
import type { PlanDayOptions } from './agenda.js';
import { withCustomPeriodic } from './periodic.js';
import { isPeopleRight, type Plan } from './plan.js';
import { methodDay, planAsRun, programDay, programRunPerformed, runPerformed, type MethodDay } from './habit-method.js';
import { runningPrograms, type CheckInValue, type SinProgram } from './sin-program.js';
import type { Store } from './storage.js';

export interface HabitBed {
  kind: 'habit';
  planId: string;
  /** The flowered days, ascending. */
  flowers: LocalDate[];
  /** «منهجية الزلّات»: «يوم زلّة» days: no flower and no break, a small mark. */
  slipDays?: LocalDate[];
  /**
   * «منهجية الزلّات»: the run this row shows. A relapse starts a new row and the old one stays (`archived`), with its
   * performed days.
   */
  run?: { from: LocalDate; to: LocalDate | null; performed: number; archived: boolean };
}

export interface ProgramBed {
  kind: 'program';
  /** Position among the running programs (their store order), for a neutral label and a stable key. */
  index: number;
  /** Shown only inside the flower's sheet once the member opens it on purpose; never on the garden itself. */
  sinSlug: string;
  flowers: LocalDate[];
  /** «منهجية الزلّات»: the program's slip days in this row (a mark, never a word). */
  slipDays?: LocalDate[];
  /** «منهجية الزلّات»: the count this row shows; a relapse starts a new row and the old one stays. */
  run?: HabitBed['run'];
}

export type GardenBed = HabitBed | ProgramBed;

export interface GardenLogOptions extends PlanDayOptions {
  /** The catalog's periodic acts (the same predicate the limits and the streak take); the member's own acts are added. */
  isPeriodicAct?: (plan: Plan) => boolean;
}

const FLOWER_STATES: readonly DayLogState[] = ['done', 'partial'];
const HIDDEN_STATES: readonly DayLogState[] = ['archived', 'beforeStart', 'future'];
const HELD_VALUES: readonly CheckInValue[] = ['held', 'weak'];

/** True when a habit's day is a flower. */
export function isHabitFlower(state: DayLogState): boolean {
  return FLOWER_STATES.includes(state);
}

/** True when a program's check-in is a flower («ثبتّ» or «ضعفت ولم أقع»). */
export function isProgramFlower(value: CheckInValue): boolean {
  return HELD_VALUES.includes(value);
}

/**
 * The beds of the garden from `from` to `to` (days after `today` are never flowers): one per habit that existed in the
 * range outside its archive time (the week table's rows), then one per running program started by `to`.
 */
export function gardenBeds(
  store: Pick<Store, 'settings' | 'plans' | 'programs'>,
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
  opts: GardenLogOptions = {},
): GardenBed[] {
  const days = eachDay(from, to);
  const periodic = withCustomPeriodic(opts.isPeriodicAct);
  const habits: GardenBed[] = [];
  for (const plan of store.plans) {
    if (periodic(plan) || plan.createdOn > to) continue;
    if (plan.method && !isPeopleRight(plan)) {
      habits.push(...methodBeds(store, plan, days, today, opts));
      continue;
    }
    const states = days.map((date) => dayLogState(store, plan, date, today, opts));
    if (states.every((s) => HIDDEN_STATES.includes(s))) continue;
    habits.push({ kind: 'habit', planId: plan.id, flowers: days.filter((_, i) => isHabitFlower(states[i] as DayLogState)) });
  }
  const programs: GardenBed[] = runningPrograms(store.programs)
    .filter((p) => p.startedOn <= to)
    .flatMap((p, index) => programBeds(p, index, from, minDate(to, today), today));
  return [...habits, ...programs];
}

const FLOWER_DAYS: readonly MethodDay[] = ['kept', 'minimum', 'extra', 'excuse'];

/** One row per run of a method habit that has days in `days` (archived runs first, oldest first). */
function methodBeds(store: Pick<Store, 'settings'>, plan: Plan, days: readonly LocalDate[], today: LocalDate, opts: PlanDayOptions): HabitBed[] {
  const m = plan.method;
  if (!m) return [];
  const segments = [
    ...(m.runs ?? []).map((run) => ({ view: planAsRun(plan, run), from: run.from, to: run.to as LocalDate | null, performed: run.performed, archived: true })),
    { view: plan, from: m.runFrom, to: null as LocalDate | null, performed: runPerformed(plan, today), archived: false },
  ];
  const beds: HabitBed[] = [];
  for (const seg of segments) {
    const inRun = days.filter((d) => d >= seg.from && (seg.to === null || d <= seg.to) && d <= today);
    if (inRun.length === 0 && (seg.archived || days.every((d) => d < seg.from))) continue;
    const end = seg.to ?? today;
    const verdicts = inRun.map((d) => [d, methodDay(store, seg.view, d, end, opts)] as const);
    beds.push({
      kind: 'habit',
      planId: plan.id,
      flowers: verdicts.filter(([, v]) => FLOWER_DAYS.includes(v)).map(([d]) => d),
      slipDays: verdicts.filter(([, v]) => v === 'slip').map(([d]) => d),
      run: { from: seg.from, to: seg.to, performed: seg.performed, archived: seg.archived },
    });
  }
  return beds;
}

/**
 * A program's rows: one per count once it has the method (archived first), else (and for people's rights) one row of its
 * flowers.
 */
function programBeds(program: SinProgram, index: number, from: LocalDate, last: LocalDate, today: LocalDate): ProgramBed[] {
  const flowersIn = (a: LocalDate, b: LocalDate) =>
    program.checkIns
      .filter((c) => c.date >= a && c.date <= b && c.date >= program.startedOn && isProgramFlower(c.value))
      .map((c) => c.date)
      .sort();
  const m = program.method;
  if (!m || isPeopleRight(program)) return [{ kind: 'program', index, sinSlug: program.sinSlug, flowers: flowersIn(from, last) }];
  const segments = [
    ...(m.runs ?? []).map((run) => ({ from: run.from, to: run.to as LocalDate | null, judgedFrom: run.judgedFrom ?? run.from, performed: run.performed, archived: true })),
    { from: m.runFrom, to: null as LocalDate | null, judgedFrom: m.from, performed: programRunPerformed(program, today), archived: false },
  ];
  const beds: ProgramBed[] = [];
  for (const seg of segments) {
    const a = maxDate(from, seg.from);
    const b = seg.to === null ? last : minDate(last, seg.to);
    if (a > b && (seg.archived || last < seg.from)) continue;
    const view: SinProgram = { ...program, method: { ...m, runFrom: seg.from, from: seg.judgedFrom } };
    const end = seg.to ?? today;
    beds.push({
      kind: 'program',
      index,
      sinSlug: program.sinSlug,
      flowers: a <= b ? flowersIn(a, b) : [],
      slipDays: a <= b ? eachDay(a, b).filter((d) => programDay(view, d, end) === 'slip') : [],
      run: { from: seg.from, to: seg.to, performed: seg.performed, archived: seg.archived },
    });
  }
  return beds;
}

/** All the flowers of the beds. */
export function flowerCount(beds: readonly GardenBed[]): number {
  return beds.reduce((sum, bed) => sum + bed.flowers.length, 0);
}

// ── The flowers' drawing ─────────────────────────────────────────────────────────────────────────────────────
// Shared so the website and the app draw the same flowers. One flower stands in a FLOWER_BOX: its head, a short stem
// and one leaf, its foot on the bed's ground line (y = FLOWER_BOX.height). Three kinds, one per bed (stable by key),
// so a garden is not one mark repeated; a «تخفَّف» bed takes its kind the same way, never a kind of its own.

export const FLOWER_BOX = { width: 24, height: 28 } as const;
export const FLOWER_KINDS = 3;

/** A bed's kind of flower, stable for its key (a plan id, or a program's index). */
export function flowerKind(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % FLOWER_KINDS;
}

const HEAD = { x: 12, y: 10 } as const;
const STEM_FOOT = 27;
const round = (n: number) => String(Math.round(n * 100) / 100);

type Point = readonly [number, number];

/** A petal from the head's centre, pointing at `angle` degrees (0 = up): start, two curves, back to the centre. */
function petal(angle: number, length: number, width: number): Point[] {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const local: Point[] = [
    [0, 0],
    [-width, -0.35 * length],
    [-0.8 * width, -0.95 * length],
    [0, -length],
    [0.8 * width, -0.95 * length],
    [width, -0.35 * length],
    [0, 0],
  ];
  return local.map(([x, y]) => [HEAD.x + x * cos - y * sin, HEAD.y + x * sin + y * cos]);
}

function petalsOf(kind: number): Point[][] {
  if (kind === 0) return [0, 72, 144, 216, 288].map((a) => petal(a, 8, 3.6));
  if (kind === 1) return [45, 135, 225, 315].map((a) => petal(a, 7.5, 4.4));
  return [];
}

/**
 * The path data of one flower of `kind` drawn at (x, y) (its box's top-left) and `scale`: `outline` (petals or cup, stem
 * and leaf: stroked, the closed shapes filled) and `heart` (the head's centre: filled with the stroke colour). Several
 * flowers' strings can be joined into one path, which is what keeps a month of flowers cheap to draw.
 */
export function flowerPaths(kind: number, x = 0, y = 0, scale = 1): { outline: string; heart: string } {
  const at = ([px, py]: Point) => `${round(x + px * scale)} ${round(y + py * scale)}`;
  const parts = petalsOf(kind).map(
    (q) => `M${at(q[0]!)}C${at(q[1]!)} ${at(q[2]!)} ${at(q[3]!)}C${at(q[4]!)} ${at(q[5]!)} ${at(q[6]!)}Z`,
  );
  const tulip = kind === 2;
  if (tulip) {
    parts.push(`M${at([7, 8])}C${at([7, 14.5])} ${at([17, 14.5])} ${at([17, 8])}L${at([17, 3.5])}L${at([14.5, 6])}L${at([12, 2.5])}L${at([9.5, 6])}L${at([7, 3.5])}Z`);
  }
  parts.push(`M${at([12, tulip ? 13 : HEAD.y + 8])}L${at([12, STEM_FOOT])}`);
  parts.push(`M${at([12, 23])}C${at([14.5, 21])} ${at([16.5, 21.5])} ${at([17, 22.5])}C${at([15, 24])} ${at([13.5, 24])} ${at([12, 23])}Z`);
  const r = round(2 * scale);
  const heart = tulip ? '' : `M${at([HEAD.x - 2, HEAD.y])}a${r} ${r} 0 1 0 ${round(4 * scale)} 0a${r} ${r} 0 1 0 ${round(-4 * scale)} 0Z`;
  return { outline: parts.join(''), heart };
}
