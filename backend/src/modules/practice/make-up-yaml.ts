/**
 * Reads prisma/taxonomy/makeup.yaml: what becomes of each habit's day that passed without it, and the good deed offered
 * after a sin (practice-core `make-up.ts`). A row the sheikh has not answered (`pendingSheikh`) keeps its rule but is
 * served with the neutral line and no evidence; a sin's first suggestion is left out until then, and nothing of
 * `heldSins` is served. A habit of people's rights has `kind: right`: nothing is served for it, since no deed stands in
 * place of the right (practice-core `markRightGiven`). Any problem throws with the row's name, so a reviewer's mistake fails the unit test.
 */
import { CUSTOM_HABIT_KEY, CUSTOM_PERIODIC_KEY, validateMakeUpRule, type HabitMakeUp, type MakeUpRule, type SinCategory, type SinReturns } from '@thekra/practice-core';
import { topicSide } from '../taxonomy/topic-pairs.js';
import { parseYaml, type YamlMap, type YamlValue } from './practice-yaml.js';

const FILE = 'makeup.yaml';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HABIT_FIELDS = ['key', 'kind', 'from', 'until', 'substitutes', 'basis', 'evidence', 'pendingTexts', 'lineAr', 'lineEn', 'pendingSheikh', 'sheikhQuestion'];
const RETURN_FIELDS = ['sin', 'suggested', 'lineAr', 'lineEn', 'pendingSheikh', 'sheikhQuestion'];
const TOP_FIELDS = ['review', 'neutral', 'habits', 'custom', 'returnLine', 'returnChoices', 'returns', 'heldSins'];

interface Line {
  lineAr: string;
  lineEn: string;
}

export interface CustomMakeUpLines {
  habit: Line;
  periodic: Line;
}

export interface MakeUpCatalog {
  habits: Map<string, HabitMakeUp>;
  custom: CustomMakeUpLines;
  returns: SinReturns;
}

/** What the reader needs of a catalog habit. */
interface KnownHabit {
  key: string;
  track: string;
  slips?: { category?: SinCategory };
}

function fail(where: string, message: string): never {
  throw new Error(`${FILE}: ${where}: ${message}`);
}

function map(value: YamlValue | undefined, where: string, fields: readonly string[]): YamlMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(where, 'expected a mapping');
  const unknown = Object.keys(value).find((key) => !fields.includes(key));
  if (unknown) fail(where, `unknown field "${unknown}"`);
  return value;
}

function list(value: YamlValue | undefined, where: string): YamlValue[] {
  if (!Array.isArray(value) || value.length === 0) fail(where, 'expected a non-empty list');
  return value;
}

function text(row: YamlMap, key: string, where: string): string {
  const value = row[key];
  if (typeof value !== 'string' || value.trim() === '') fail(where, `${key} must be a non-empty string`);
  return value;
}

const line = (row: YamlMap, where: string): Line => ({ lineAr: text(row, 'lineAr', where), lineEn: text(row, 'lineEn', where) });

/** `pendingSheikh: true`, which always names its question. */
function isPending(row: YamlMap, where: string): boolean {
  if (row['pendingSheikh'] === undefined) return false;
  if (row['pendingSheikh'] !== true) fail(where, 'pendingSheikh must be true (delete the line once the sheikh approves)');
  text(row, 'sheikhQuestion', where);
  return true;
}

function readHabitRow(raw: YamlValue, index: number, offered: ReadonlyMap<string, KnownHabit>, neutral: Line): [string, HabitMakeUp | null] {
  const row = map(raw, `habits[${index}]`, HABIT_FIELDS);
  const key = text(row, 'key', `habits[${index}]`);
  const where = `habits.${key}`;
  const habit = offered.get(key);
  if (!habit) fail(where, 'is not a habit that can be added');
  const { kind, from, until, substitutes, basis } = row;
  if ((kind === 'right') !== (habit.slips?.category === 'haqq_ibad')) fail(where, "kind right is for the habits of people's rights, and only right is");
  if (kind === 'right') {
    map(raw, where, ['key', 'kind', 'sheikhQuestion']);
    return [key, null];
  }
  const rule = (kind === 'substitute' ? { kind, substitutes } : { kind, ...(from !== undefined ? { from } : {}), until }) as unknown as MakeUpRule;
  const error = validateMakeUpRule(rule);
  if (error) fail(where, error);
  if (kind === 'substitute' ? from !== undefined || until !== undefined : substitutes !== undefined) fail(where, `a ${String(kind)} rule has no such field`);
  if (habit.slips !== undefined && rule.kind !== 'substitute') fail(where, 'a habit counted by slips is never made up');
  if (rule.kind === 'substitute') {
    const bad = rule.substitutes.find((other) => other === key || !offered.has(other));
    if (bad !== undefined) fail(where, `substitute "${bad}" is not another habit that can be added`);
  }
  if (basis !== 'text' && basis !== 'organizational') fail(where, 'basis must be text or organizational');
  const evidence = row['evidence'] === undefined ? [] : list(row['evidence'], `${where}.evidence`);
  if (!evidence.every((id): id is string => typeof id === 'string' && UUID.test(id))) fail(where, 'evidence must list Quote ids');
  if (basis === 'organizational' && evidence.length > 0) fail(where, 'an organizational row carries no evidence');
  if (isPending(row, where)) {
    line(row, where);
    return [key, { ...rule, ...neutral, basis, evidence: [], suggested: true }];
  }
  return [key, { ...rule, ...line(row, where), basis, evidence }];
}

function habitKeys(value: YamlValue | undefined, where: string, offered: ReadonlyMap<string, KnownHabit>): string[] {
  return list(value, where).map((key) => {
    if (typeof key !== 'string' || !offered.has(key)) fail(where, `"${String(key)}" is not a habit that can be added`);
    return key;
  });
}

function readReturns(file: YamlMap, offered: ReadonlyMap<string, KnownHabit>): SinReturns {
  const sins: SinReturns['sins'] = {};
  const seen = new Set<string>();
  const sinOf = (row: YamlMap, where: string): string => {
    const sin = text(row, 'sin', where);
    if (topicSide(sin) !== 'AVOID') fail(where, `"${sin}" is not an AVOID topic`);
    if (seen.has(sin)) fail(where, `"${sin}" is named twice`);
    seen.add(sin);
    return sin;
  };
  list(file['returns'], 'returns').forEach((raw, index) => {
    const row = map(raw, `returns[${index}]`, RETURN_FIELDS);
    const sin = sinOf(row, `returns[${index}]`);
    const where = `returns.${sin}`;
    const isWaiting = isPending(row, where);
    const suggested = row['suggested'] === undefined ? undefined : habitKeys([row['suggested']], where, offered)[0];
    const own = row['lineAr'] === undefined ? undefined : line(row, where);
    sins[sin] = isWaiting ? {} : { ...(suggested !== undefined ? { suggested } : {}), ...own };
  });
  list(file['heldSins'], 'heldSins').forEach((raw, index) => {
    const row = map(raw, `heldSins[${index}]`, RETURN_FIELDS);
    sinOf(row, `heldSins[${index}]`);
    text(row, 'sheikhQuestion', `heldSins[${index}]`);
  });
  return { ...line(map(file['returnLine'], 'returnLine', ['lineAr', 'lineEn']), 'returnLine'), choices: habitKeys(file['returnChoices'], 'returnChoices', offered), sins };
}

export function readMakeUp(source: string, habits: readonly KnownHabit[]): MakeUpCatalog {
  const file = map(parseYaml(source, FILE), 'the file', TOP_FIELDS);
  const offered = new Map(habits.filter((habit) => habit.track !== 'chapter').map((habit) => [habit.key, habit]));
  const neutral = line(map(file['neutral'], 'neutral', ['lineAr', 'lineEn']), 'neutral');
  const rows = list(file['habits'], 'habits').map((raw, index) => readHabitRow(raw, index, offered, neutral));
  const byKey = new Map(rows);
  if (byKey.size !== rows.length) fail('habits', 'a habit is named twice');
  const missing = [...offered.keys()].filter((key) => !byKey.has(key));
  if (missing.length > 0) fail('habits', `no row for ${missing.join(', ')}`);
  const custom = new Map(
    list(file['custom'], 'custom').map((raw, index) => {
      const row = map(raw, `custom[${index}]`, ['key', 'lineAr', 'lineEn']);
      return [text(row, 'key', `custom[${index}]`), line(row, `custom[${index}]`)] as const;
    }),
  );
  const habit = custom.get(CUSTOM_HABIT_KEY);
  const periodic = custom.get(CUSTOM_PERIODIC_KEY);
  if (!habit || !periodic || custom.size !== 2) fail('custom', `must hold ${CUSTOM_HABIT_KEY} and ${CUSTOM_PERIODIC_KEY}`);
  const served = new Map([...byKey].flatMap(([key, makeUp]) => (makeUp ? [[key, makeUp] as const] : [])));
  return { habits: served, custom: { habit, periodic }, returns: readReturns(file, offered) };
}
