import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isOfferedSin, MURAQABA_QUOTE_IDS, PEOPLE_RIGHT_DEEDS, PERIODIC_ACTS, PERIODIC_TEMPLATE_KEYS, returnOffer, sinTrackOf, stagesFor, validateRule } from '@thekra/practice-core';
import { taxonomyFilePath } from '../taxonomy/taxonomy-files.js';
import { listedDeedTopics, topicSide } from '../taxonomy/topic-pairs.js';
import { buildPracticeCatalog, practiceCatalog, programForSin, scheduleForDeed } from './practice-catalog.js';
import { parseYaml, type YamlMap } from './practice-yaml.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const schedulesText = readFileSync(taxonomyFilePath('deed-schedules.yaml'), 'utf8');
const programsText = readFileSync(taxonomyFilePath('sin-programs.yaml'), 'utf8');
const makeUpText = readFileSync(taxonomyFilePath('makeup.yaml'), 'utf8');

describe('practice catalog — the real reviewer files', () => {
  const cwd = process.cwd();
  // The files resolve from the module (and are embedded in the bundle), never from process.cwd().
  beforeAll(() => process.chdir(tmpdir()));
  afterAll(() => process.chdir(cwd));

  const catalog = practiceCatalog();
  const { occasions, habits, sinPrograms } = catalog;

  it('loads occasions, habits and programs', () => {
    expect(occasions.map((o) => o.key)).toEqual(
      expect.arrayContaining(['ayyam-bid', 'ithnayn-khamis', 'arafah', 'ashura', 'shawwal-six', 'jumua']),
    );
    expect(habits.length).toBeGreaterThan(5);
    expect(sinPrograms.programs.length).toBeGreaterThan(0);
    expect(sinPrograms.review).toBe('pending-sheikh');
  });

  it('every rule passes practice-core validateRule', () => {
    for (const rule of [...occasions.map((o) => o.rule), ...habits.map((h) => h.defaultRule)]) {
      expect(validateRule(rule)).toBeNull();
    }
  });

  it('every deed is a DO topic and every sin an AVOID topic of taxonomy.yaml', () => {
    for (const deed of [...occasions, ...habits].map((item) => item.deed)) expect(topicSide(deed), deed).toBe('DO');
    for (const { sin } of sinPrograms.programs) expect(topicSide(sin), sin).toBe('AVOID');
  });

  it('every evidence id is a UUID', () => {
    const ids = [
      ...occasions.flatMap((o) => o.evidence),
      ...habits.flatMap((h) => h.evidence),
      ...sinPrograms.programs.flatMap((p) => p.evidence),
      ...Object.values(sinPrograms.common.stages).flatMap((stage) => stage.evidence ?? []),
      ...(sinPrograms.common.afterFall.evidence ?? []),
    ];
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) expect(id).toMatch(UUID);
  });

  it('has a text for every practice-core stage, Arabic and English lists of equal length', () => {
    for (const stage of [...stagesFor('haqq_allah'), ...stagesFor('haqq_ibad')]) {
      expect(sinPrograms.common.stages[stage].titleAr).toBeTruthy();
    }
    for (const program of sinPrograms.programs) {
      expect(program.actionsEn.length, program.sin).toBe(program.actionsAr.length);
    }
  });

  it('is exactly the parsed files: nothing renamed, added or dropped', () => {
    const schedules = parseYaml(schedulesText) as YamlMap;
    expect(JSON.parse(JSON.stringify(occasions))).toEqual(schedules['occasions']);
    // `track` is derived for a written habit that does not say it (`timed`, or `periodic` from its kind).
    const written = (schedules['habits'] as YamlMap[]).map((h) => ({ ...h, track: h['track'] ?? (h['kind'] === 'periodic' ? 'periodic' : 'timed') }));
    // `makeup` is joined from makeup.yaml.
    expect(JSON.parse(JSON.stringify(habits.filter((h) => !h.generic).map(({ makeup: _joined, ...h }) => h)))).toEqual(written);
    // `peopleRightsCondition` is the last line of `peopleRightsRuling`.
    const { peopleRightsCondition: _derived, ...common } = sinPrograms.common;
    expect(JSON.parse(JSON.stringify({ ...sinPrograms, common }))).toEqual(parseYaml(programsText));
    expect(Object.keys(sinPrograms.common.stages)).toEqual(Object.keys((parseYaml(programsText) as { common: { stages: YamlMap } }).common.stages));
  });

  it('keeps the YAML field names and values as written (camelCase)', () => {
    expect(occasions.find((o) => o.key === 'arafah')).toEqual({
      key: 'arafah',
      titleAr: 'صيام يوم عرفة (9 ذو الحجة)',
      titleEn: 'Fasting the Day of Arafah (9 Dhu al-Hijja)',
      deed: 'siyam',
      rule: { kind: 'hijriYearly', month: 12, day: 9 },
      basis: 'text',
      evidence: ['0d77e977-f40b-473b-8b14-42b5fb82951a'],
    });
    expect(habits.find((h) => h.key === 'adhkar-sabah-masa')).toMatchObject({
      unit: 'count',
      start: { far: 10, near: 33 },
      ceiling: 100,
      defaultSlots: ['07:00', '18:00'],
    });
    expect(sinPrograms.common.stages.harms.bodyAr.startsWith('اقرأ ما ورد فيها من نصوص')).toBe(true);
  });

  it('round 7: every other listed good deed is a habit of its own topic, except notHabits', () => {
    const schedules = parseYaml(schedulesText) as YamlMap;
    const notHabits = new Set(schedules['notHabits'] as string[]);
    const writtenDeeds = new Set((schedules['habits'] as YamlMap[]).map((h) => h['deed'] as string));
    const expected = listedDeedTopics().filter((t) => !writtenDeeds.has(t.slug) && !notHabits.has(t.slug));
    const generic = habits.filter((h) => h.generic);
    expect(generic.map((h) => h.deed)).toEqual(expected.map((t) => t.slug));
    expect(generic.length).toBeGreaterThan(40);
    // After the written habits, named after the topic, once a day, one time, no evidence of their own.
    expect(habits.findIndex((h) => h.generic)).toBe(habits.length - generic.length);
    const { makeup, ...sidq } = generic.find((h) => h.deed === 'sidq') ?? {};
    expect(makeup).toMatchObject({ kind: 'substitute' });
    expect(sidq).toEqual({
      key: 'deed-sidq',
      track: 'heart',
      titleAr: 'الصدق',
      titleEn: 'Truthfulness',
      deed: 'sidq',
      unit: 'times',
      unitLabelAr: 'مرة',
      unitLabelEn: 'time',
      start: { far: 1, near: 1 },
      ceiling: 1,
      // «منهجية الزلّات» (topicSlips): counted by slips once, at the end of the day.
      slips: { ar: 'كذبة', en: 'a lie' },
      defaultRule: { kind: 'daily' },
      defaultSlots: ['21:00'],
      basis: 'organizational',
      evidence: [],
      generic: true,
    });
    expect(generic.filter((h) => h.slips)).toHaveLength(26);
    expect(generic.find((h) => h.deed === 'shukr')?.slips).toBeUndefined();
    // A sin that wrongs people (round 9, م1): its near target is 0, so the catalog names it.
    expect(generic.find((h) => h.deed === 'hifz-al-lisan')?.slips?.category).toBe('haqq_ibad');
    expect(generic.filter((h) => h.slips?.category === 'haqq_ibad').map((h) => h.deed).sort()).toEqual(['adl', 'hifz-al-lisan', 'husn-ishra', 'kaff-al-ghadab', 'satr-muslim']);
    // Hidden or unlisted topics, the excluded deeds and the Hereafter page are never habits.
    for (const slug of ['jihad', 'kaffarat', 'tark-lillah', 'hajj', 'dhikr-akhira', 'salah']) {
      expect(habits.some((h) => h.deed === slug), slug).toBe(false);
    }
    expect(scheduleForDeed('dua').habits.map((h) => h.key)).toEqual(['deed-dua']);
  });

  it('catalog review (owner 2026-12-22): every habit has a track; chapters point to habits; no time means no window', () => {
    expect(habits.every((h) => h.track !== undefined)).toBe(true);
    const chapters = habits.filter((h) => h.track === 'chapter');
    // The 23 chapters of the review, «محاسبة النفس» sent to «محاسبة المساء», and the four states of the heart (round 9).
    expect(chapters).toHaveLength(28);
    expect(chapters.map((h) => h.deed)).toEqual(
      expect.arrayContaining(['mahabbat-allah', 'sunna', 'husn-khuluq', 'muhasaba', 'ikhlas', 'muraqaba', 'tawakkul', 'khawf-raja']),
    );
    expect(habits.find((h) => h.deed === 'mahabbat-allah')?.see).toEqual(['deed-salat-ala-nabi', 'adhkar-sabah-masa']);
    expect(habits.find((h) => h.deed === 'muhasaba')?.see).toEqual(['evening-review']);
    expect(habits.filter((h) => h.track === 'heart')).toHaveLength(10);
    for (const h of habits.filter((x) => x.track === 'counted' || x.track === 'heart')) {
      expect(h.window, h.key).toBeUndefined();
      expect(h.defaultSlots, h.key).toEqual(['21:00']);
    }
    expect(habits.filter((h) => h.kind === 'periodic').every((h) => h.track === 'periodic')).toBe(true);
    // Once a day is «مرة» with a ceiling of one: no «زِد خطوة» on a deed done once.
    expect(habits.filter((h) => h.generic && h.unit === 'times').every((h) => h.ceiling === 1)).toBe(true);
  });

  it('catalog review: the measure of صلاة الجماعة, الصلاة على النبي ﷺ and الاستغفار', () => {
    expect(habits.find((h) => h.deed === 'salat-fi-jamaah')).toMatchObject({
      track: 'timed',
      unit: 'count',
      unitLabelAr: 'صلاة',
      start: { far: 1, near: 1 },
      ceiling: 5,
      beforePrayer: true,
      window: { anchors: ['after-fajr', 'after-dhuhr', 'after-asr', 'after-maghrib', 'after-isha'] },
    });
    for (const deed of ['salat-ala-nabi', 'tawba']) {
      const habit = habits.find((h) => h.deed === deed);
      expect(habit).toMatchObject({ track: 'counted', unit: 'count' });
      expect(habit?.ceiling).toBeUndefined();
      expect(habit?.unitSeconds).toBeUndefined();
    }
  });

  it('rejects a generated topic without a track, a chapter pointing to a chapter, and a window on a counted habit', () => {
    const withoutTrack = schedulesText.replace('  timed: [dua, salat-fi-jamaah]', '  timed: [dua]');
    expect(() => buildPracticeCatalog(withoutTrack, programsText, makeUpText)).toThrow(/no track for salat-fi-jamaah/);
    const toChapter = schedulesText.replace('  wara: []', '  wara: [deed-sunna]');
    expect(() => buildPracticeCatalog(toChapter, programsText, makeUpText)).toThrow(/"deed-sunna" is not a habit that can be added/);
    const timedSmile = schedulesText.replace("    track: counted\n    defaultSlots: ['21:00']\n    basis: organizational\n    evidence: [d41a254a", "    track: counted\n    defaultSlots: ['21:00']\n    window: { from: fajr, to: isha, anchors: [after-fajr] }\n    basis: organizational\n    evidence: [d41a254a");
    expect(timedSmile).not.toBe(schedulesText);
    expect(() => buildPracticeCatalog(timedSmile, programsText, makeUpText)).toThrow(/a counted habit has no time, so no window/);
  });

  it('catalog review: every listed sin but intihar has a «تخفّف» track (intihar is handled on its own)', () => {
    const named = Object.values(sinPrograms.tracks).flat();
    const taxonomy = readFileSync(taxonomyFilePath('taxonomy.yaml'), 'utf8');
    const avoid = [...taxonomy.matchAll(/\{ slug: ([a-z0-9-]+),[^\n]*side: AVOID(?![^\n]*hidden: true)/g)].map((m) => m[1] as string).filter((slug) => slug !== 'intihar');
    expect(avoid.length).toBeGreaterThan(80);
    expect([...named].sort()).toEqual([...avoid].sort());
    expect(sinPrograms.tracks.knowledge).toContain('shirk');
    expect(sinPrograms.tracks.addiction).toContain('nazar-shashat');
    expect(sinPrograms.tracks.daily).toContain('ghibah');
  });

  it('scheduleForDeed filters by deed slug', () => {
    const siyam = scheduleForDeed('siyam');
    expect(siyam.occasions.map((o) => o.key)).toEqual(['ayyam-bid', 'ithnayn-khamis', 'arafah', 'ashura', 'shawwal-six']);
    expect(siyam.habits.map((h) => h.key)).toEqual(['siyam-ayyam-bid', 'siyam-ithnayn-khamis', 'siyam-arafah', 'siyam-ashura']);
    expect(scheduleForDeed('dhikr').habits.map((h) => h.key)).toEqual(['adhkar-sabah-masa', 'tasbih-after-salah']);
    expect(scheduleForDeed('no-such-deed')).toEqual({ habits: [], occasions: [] });
  });

  it('lists the «أعمال دورية» templates: people lists (one per circle) and dated acts; old habit keys stay', () => {
    const periodic = practiceCatalog().habits.filter((h) => h.kind === 'periodic');
    expect(periodic.map((h) => [h.key, h.people ?? null])).toEqual([
      ['sadaqah-weekly', null],
      ['silat-ar-rahim', 'kin'],
      ['birr-walidayn', 'parents'],
      ['tafaqqud-jiran', 'neighbors'],
      ['tafaqqud-sadiq', 'friends'],
      ['iyadat-marid', 'sick'],
      ['siyam-ayyam-bid', null],
      ['siyam-ithnayn-khamis', null],
      ['siyam-arafah', null],
      ['siyam-ashura', null],
      ['kahf-jumua', null],
      ['khatma', null],
      ['ziyarat-qubur', null],
    ]);
    expect(practiceCatalog().habits.find((h) => h.key === 'birr-call')?.kind).toBeUndefined();
    // The templates added on 2026-10-31 reuse ids already used (and verified) elsewhere in the file,
    const before = new Set(['sadaqah-weekly', 'silat-ar-rahim']);
    const known = new Set(
      [...practiceCatalog().occasions, ...practiceCatalog().habits.filter((h) => h.kind !== 'periodic' || before.has(h.key))].flatMap(
        (x) => x.evidence,
      ),
    );
    // …or ids checked against production and marked so on their line (`# checked: <date> …`).
    const checked = new Set([...schedulesText.matchAll(/\[([0-9a-f-]{36})\] # checked: /g)].map((m) => m[1]));
    for (const h of periodic.filter((x) => !before.has(x.key))) {
      for (const id of h.evidence) expect(known.has(id) || checked.has(id), `${h.key} ${id}`).toBe(true);
    }
  });

  it('round 6: every template of the practice-core periodic acts exists, is periodic and has public evidence ids', () => {
    const byKey = new Map(practiceCatalog().habits.map((h) => [h.key, h]));
    for (const key of PERIODIC_TEMPLATE_KEYS) {
      const h = byKey.get(key);
      expect(h, key).toBeDefined();
      expect(h?.kind, key).toBe('periodic');
      expect(h?.evidence.length, key).toBeGreaterThan(0);
    }
    // «صلة الرحم والأحباب» holds every people list; every people template belongs to it.
    const silat = PERIODIC_ACTS.find((a) => a.key === 'silat');
    const people = practiceCatalog().habits.filter((h) => h.people !== undefined).map((h) => h.key);
    expect([...(silat?.templates ?? [])].sort()).toEqual([...people].sort());
    expect(PERIODIC_ACTS).toHaveLength(8);
    // The two yearly fasts reuse exactly the rule and ids of their occasions (no new text).
    const occ = new Map(practiceCatalog().occasions.map((o) => [o.key, o]));
    for (const [template, occasion] of [['siyam-arafah', 'arafah'], ['siyam-ashura', 'ashura']] as const) {
      expect(byKey.get(template)?.defaultRule).toEqual(occ.get(occasion)?.rule);
      expect(byKey.get(template)?.evidence).toEqual(occ.get(occasion)?.evidence);
    }
  });

  it('maps each habit deed to its branches of faith (taxonomy.yaml) and carries the story ids (heart-texts.yaml)', () => {
    const { deedBranches, stories } = practiceCatalog();
    const deeds = new Set(practiceCatalog().habits.map((h) => h.deed));
    for (const [deed, branches] of Object.entries(deedBranches)) {
      expect(deeds.has(deed), deed).toBe(true);
      expect(branches.length).toBeGreaterThan(0);
      for (const n of branches) expect(n >= 1 && n <= 77, `${deed} ${n}`).toBe(true);
    }
    expect(Object.keys(stories).sort()).toEqual(['fasila', 'ghiras-janna', 'ghusn-shawk', 'marad-safar', 'qatil-al-mia']);
  });

  it('carries the «لحظة مجاهدة» lists (heart-texts.yaml)', () => {
    const { mujahada } = practiceCatalog();
    expect(Object.keys(mujahada)).toEqual(['verses', 'sayings', 'multiplierHadith', 'sittingPrayerHadith', 'easyHighReward']);
    expect(mujahada.verses.length).toBeGreaterThanOrEqual(8);
    expect(mujahada.verses.length).toBeLessThanOrEqual(15);
    expect(mujahada.verses.every((passage) => passage.length >= 1 && passage.length <= 3)).toBe(true);
    expect(mujahada.sayings).toEqual([]);
    expect(mujahada.multiplierHadith).toBe('f8ee2864-b801-432d-9644-b05b99db34b0');
    expect(mujahada.sittingPrayerHadith).toBe('e9026ac0-00d6-4c6d-bb03-9fbed245a740');
    expect(mujahada.easyHighReward).toContain('birr-al-walidayn');
    expect(mujahada.easyHighReward.length).toBeGreaterThanOrEqual(6);
  });

  it('every prayer habit has a time window; Duha is never after Dhuhr and offers no prayer anchor (owner, 2026-11-01)', () => {
    const byKey = new Map(practiceCatalog().habits.map((h) => [h.key, h]));
    expect(byKey.get('duha')?.window).toEqual({ from: 'sunrise', fromMinutes: 15, to: 'dhuhr', toMinutes: -10, anchors: [] });
    expect(byKey.get('witr')?.window?.anchors).toEqual(['after-isha', 'before-sleep']);
    expect(byKey.get('qiyam-last-third')?.window?.from).toBe('lastThird');
  });

  it('carries the «لحظة مجاهدة» acts per sin (F-09): AVOID topics, public-text ids, generic acts, no wudu for anger', () => {
    const { moment } = sinPrograms;
    expect(moment.generic.map((t) => t.key)).toEqual(['istiadha', 'allah-sees', 'leave-the-place', 'ask-allah']);
    expect(Object.keys(moment.sins).length).toBeGreaterThanOrEqual(14);
    for (const slug of [...Object.keys(moment.sins), ...Object.keys(moment.aliases)]) expect(topicSide(slug), slug).toBe('AVOID');
    for (const target of Object.values(moment.aliases)) expect(Object.keys(moment.sins)).toContain(target);
    // Every written program has acts of its own.
    for (const { sin } of sinPrograms.programs) expect(moment.sins[sin]?.length, sin).toBeGreaterThan(0);
    const tools = [...moment.generic, ...Object.values(moment.sins).flat()];
    for (const tool of tools) {
      expect(tool.titleAr && tool.titleEn, tool.key).toBeTruthy();
      expect(tool.evidence.length, tool.key).toBeGreaterThan(0);
      for (const id of tool.evidence) expect(id).toMatch(UUID);
    }
    expect(moment.sins['ghadab']!.map((t) => t.key)).toEqual(['istiadha', 'sit-lie-down', 'kazm', 'speak-good-or-silent']);
    // Abu Dawud 4784 is not public: neither an act nor a program step tells the angry to make wudu.
    expect(tools.some((t) => /وضوء|توضأ/.test(t.titleAr))).toBe(false);
    expect(sinPrograms.programs.find((p) => p.sin === 'ghadab')!.actionsAr.some((a) => /توضأ/.test(a))).toBe(false);
  });

  it('programForSin: written programs keep their category, every other sin is available with none', () => {
    expect(programForSin('ghibah')).toEqual({ available: true, category: 'haqq_ibad' });
    expect(programForSin('waqt-tawasul')).toEqual({ available: true, category: 'haqq_allah' });
    // Every sin can start the common program (owner, 2026-11-01); without a written one the visitor picks the category.
    expect(programForSin('zulm')).toEqual({ available: true, category: null });
    // But a matter of belief or an addiction is not offered (catalog review, owner 2026-12-22).
    expect(programForSin('shirk')).toEqual({ available: false, category: null });
    expect(programForSin('nazar-shashat')).toEqual({ available: false, category: 'haqq_allah' });
  });
});

describe('practice catalog — validation failures', () => {
  const build = (schedules: string, programs = programsText, makeUp = makeUpText) => () => buildPracticeCatalog(schedules, programs, makeUp);

  it('takes a gradual haqq_ibad program (owner, 2026-12-22)', () => {
    const text = programsText.replace(
      /(- sin: ghibah\n\s+category: haqq_ibad\n\s+gradualAllowed:) false/,
      '$1 true',
    );
    expect(text).not.toBe(programsText);
    expect(build(schedulesText, text)).not.toThrow();
  });

  it('rejects a slip category that is not a sin category', () => {
    const text = schedulesText.replace('category: haqq_ibad }', 'category: haqq_nafs }');
    expect(text).not.toBe(schedulesText);
    expect(build(text)).toThrow('category must be one of haqq_allah, haqq_ibad');
  });

  it('rejects an invalid rule', () => {
    const text = schedulesText.replace('{ kind: hijriYearly, month: 12, day: 9 }', '{ kind: hijriYearly, month: 13, day: 9 }');
    expect(build(text)).toThrow('hijriYearly.month');
  });

  it('rejects a deed that is not a DO topic, and a sin that is not an AVOID topic', () => {
    expect(build(schedulesText.replace('deed: jumua', 'deed: ghibah'))).toThrow('"ghibah" is a topic with side AVOID');
    expect(build(schedulesText.replace('deed: jumua', 'deed: not-a-topic'))).toThrow('not a topic');
    expect(build(schedulesText, programsText.replace('sin: ghadab', 'sin: siyam'))).toThrow('expected side AVOID');
  });

  it('periodic templates: empty evidence allowed only for kind periodic; people needs periodic and a person rhythm', () => {
    const habitEmpty = schedulesText.replace('evidence: [dc2b3af0-1d8c-4f80-a5e0-397a9efd0d03]', 'evidence: []');
    expect(habitEmpty).not.toBe(schedulesText);
    expect(build(habitEmpty)).toThrow('evidence must be a non-empty list');
    expect(build(schedulesText.replace('    kind: periodic\n    people: kin\n', '    people: kin\n'))).toThrow('people needs kind: periodic');
    expect(build(schedulesText.replace('people: neighbors', 'people: colleagues'))).toThrow('people must be one of');
    expect(build(schedulesText.replace('people: neighbors', 'people: kin'))).toThrow('two people templates for circle "kin"');
    expect(
      build(schedulesText.replace("defaultRule: { kind: everyNDays, n: 30, anchor: '2026-10-31' }", 'defaultRule: { kind: monthlyDay, day: 1 }')),
    ).toThrow("a person's rhythm");
  });

  it('time estimates (owner 2026-12-21): whole seconds, never on a minutes habit; topicSeconds names generated habits only', () => {
    const { habits } = buildPracticeCatalog(schedulesText, programsText, makeUpText);
    expect(habits.find((h) => h.key === 'duha')?.unitSeconds).toBe(300);
    expect(habits.find((h) => h.key === 'deed-dua')?.unitSeconds).toBe(300);
    expect(habits.find((h) => h.key === 'deed-sidq')).not.toHaveProperty('unitSeconds');
    expect(habits.filter((h) => h.unit === 'minutes').every((h) => h.unitSeconds === undefined)).toBe(true);
    const onMinutes = schedulesText.replace('    start: { far: 2, near: 10 }\n', '    start: { far: 2, near: 10 }\n    unitSeconds: 60\n');
    expect(onMinutes).not.toBe(schedulesText);
    expect(build(onMinutes)).toThrow('a minutes habit has no unitSeconds');
    expect(build(schedulesText.replace('unitSeconds: 300  #', 'unitSeconds: 36001  #'))).toThrow('unitSeconds must be at most 36000');
    expect(build(schedulesText.replace('  dua: 300', '  duha: 300'))).toThrow('"duha" is not the topic of a generated habit');
    expect(build(schedulesText.replace('  dua: 300', '  dua: 0'))).toThrow('topicSeconds.dua must be a whole number');
  });

  it('notHabits: DO topics only, none with a written habit, none twice', () => {
    expect(build(schedulesText.replace('  - tawhid ', '  - ghibah '))).toThrow('"ghibah" is not a DO topic');
    expect(build(schedulesText.replace('  - tawhid ', '  - dhikr '))).toThrow('"dhikr" has a habit in habits');
    expect(build(schedulesText.replace('  - iman-ghayb ', '  - tawhid '))).toThrow('duplicate key "tawhid"');
  });

  it('rejects an evidence id that is not a UUID', () => {
    expect(build(schedulesText.replace('0d77e977-f40b-473b-8b14-42b5fb82951a]', 'not-a-uuid]'))).toThrow('is not valid');
  });

  it('rejects an unknown field and an English list that a comma split', () => {
    expect(build(schedulesText.replace('    basis: text\n', '    basis: text\n    note: x\n'))).toThrow('unknown field "note"');
    const split = programsText.replace("'When angry, fall silent and change your position'", 'When angry, fall silent and change your position');
    expect(build(schedulesText, split)).toThrow('actionsAr has 3 items but actionsEn has 4');
  });

  it('rejects a suggested time outside the deed window, and a bad window', () => {
    expect(build(schedulesText.replace("defaultSlots: ['09:30', '11:00']", "defaultSlots: ['09:30', '13:00']"))).toThrow(
      "13:00 is outside the deed's window",
    );
    expect(build(schedulesText.replace('      from: sunrise\n      fromMinutes: 15', '      from: noon\n      fromMinutes: 15'))).toThrow('window.from');
  });

  it('rejects a bad «لحظة مجاهدة» entry: a sin that is not an AVOID topic, a bad id, a duplicate key, a dangling alias', () => {
    expect(build(schedulesText, programsText.replace('\n    ghadab:\n      #', '\n    siyam:\n      #'))).toThrow('expected side AVOID');
    expect(build(schedulesText, programsText.replace('evidence: [558ee73d-0b03-4bf7-9629-8df391997463]', 'evidence: [nope]'))).toThrow('is not valid');
    expect(build(schedulesText, programsText.replace('- key: sit-lie-down', '- key: istiadha'))).toThrow('duplicate key "istiadha"');
    expect(build(schedulesText, programsText.replace('ghibah-raqamiya: ghibah', 'ghibah-raqamiya: hasad-x'))).toThrow('must name a sin listed under sins');
    expect(build(schedulesText, programsText.replace('        titleAr: "اجلس، فإن لم يذهب فاضطجع"\n', '        titleAr: "اجلس، فإن لم يذهب فاضطجع"\n        note: x\n'))).toThrow('unknown field "note"');
  });

  it('rejects an alternative that is not a habit key', () => {
    expect(build(schedulesText, programsText.replace('alternatives: [smile, adhkar-sabah-masa]', 'alternatives: [nope]'))).toThrow(
      'alternative "nope"',
    );
  });
});

describe('المراقبة texts (redesign §4.4)', () => {
  it('rotates only published ids already listed as evidence in the reviewed YAML files', () => {
    expect(MURAQABA_QUOTE_IDS.length).toBeGreaterThan(0);
    const evidence = [...practiceCatalog().habits.flatMap((h) => h.evidence), ...programsText.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g)!];
    for (const id of MURAQABA_QUOTE_IDS) expect(evidence).toContain(id);
  });
});

describe('makeup.yaml — what becomes of a missed day, and the return after a sin', () => {
  const { habits, sinReturns, customMakeUp, sinPrograms } = practiceCatalog();
  const rowOf = (key: string) => habits.find((habit) => habit.key === key)?.makeup;
  const file = parseYaml(makeUpText, 'makeup.yaml') as YamlMap;
  const rows = (name: string) => file[name] as YamlMap[];
  const build = (makeUp: string) => () => buildPracticeCatalog(schedulesText, programsText, makeUp);

  it('every habit that can be added has a rule, a chapter and a habit of people\'s rights none, and no two habits share one noon', () => {
    for (const habit of habits) expect(habit.makeup === undefined, habit.key).toBe(habit.track === 'chapter' || habit.slips?.category === 'haqq_ibad');
    expect(rowOf('quran-wird')).toMatchObject({ kind: 'later', until: { event: 'next-dhuhr' }, basis: 'text' });
    expect(rowOf('birr-call')).toMatchObject({ kind: 'later', until: { days: 1 }, basis: 'organizational', evidence: [] });
    expect(rowOf('smile')).toMatchObject({ kind: 'substitute', substitutes: ['salam'] });
    expect(customMakeUp.habit.lineAr).toBe('إن فاتك العمل في يومه فافعله في اليوم الذي يليه.');
    for (const habit of habits) if (habit.slips && habit.makeup) expect(habit.makeup.kind, habit.key).toBe('substitute');
  });

  it("people's rights: no deed in their place, and an-Nawawi's fourth condition word for word", () => {
    const right = rows('habits').filter((row) => row['kind'] === 'right').map((row) => row['key']);
    expect(right.sort()).toEqual(['deed-hifz-al-lisan', 'deed-kaff-al-ghadab', 'deed-satr-muslim']);
    expect(habits.filter((habit) => habit.slips?.category === 'haqq_ibad').map((habit) => habit.deed).sort()).toEqual([...PEOPLE_RIGHT_DEEDS].sort());
    const { peopleRightsCondition: condition, peopleRightsRuling: ruling } = sinPrograms.common;
    expect(condition.textAr).toMatch(/^وإن كانت المعصية تتعلق بآدمي فشروطها أربعة: هذه الثلاثة، وأن يبرأ من حق صاحبها/);
    expect(ruling.textAr.endsWith(condition.textAr)).toBe(true);
    expect(ruling.textEn.endsWith(condition.textEn)).toBe(true);
    expect(condition.sourceAr).toBe(ruling.sourceAr);
    expect(build(makeUpText.replace('    kind: right\n', '    kind: substitute\n    substitutes: [deed-tawba]\n    basis: organizational\n    lineAr: "x"\n    lineEn: "x"\n'))).toThrow('kind right is for');
    expect(build(makeUpText.replace('    kind: right\n', '    kind: right\n    substitutes: [deed-tawba]\n'))).toThrow('unknown field "substitutes"');
    expect(() => buildPracticeCatalog(schedulesText.replace(', category: haqq_ibad }', ' }'), programsText, makeUpText)).toThrow('PEOPLE_RIGHT_DEEDS');
    expect(() => buildPracticeCatalog(schedulesText, programsText.replace('وإن كانت المعصية تتعلق بآدمي', 'وإن تعلقت بآدمي'), makeUpText)).toThrow('fourth condition');
  });

  it('every line is one connected sentence', () => {
    for (const row of [...rows('habits'), ...rows('custom'), ...rows('returns'), ...rows('heldSins')]) {
      if (row['lineAr'] !== undefined) expect(String(row['lineAr']), String(row['key'] ?? row['sin'])).toMatch(/^[^.؟!]+\.$/);
    }
  });

  it('a row waiting for the sheikh works, but only its neutral line is served', () => {
    const pending = rows('habits').filter((row) => row['pendingSheikh'] === true);
    expect(pending).toHaveLength(9);
    const neutral = file['neutral'] as YamlMap;
    for (const row of pending) {
      expect(rowOf(row['key'] as string), String(row['key'])).toMatchObject({ kind: row['kind'], lineAr: neutral['lineAr'], lineEn: neutral['lineEn'], evidence: [], suggested: true });
    }
    // Deleting the one line publishes the row.
    const approved = build(makeUpText.replace(/(lineEn: "If you missed Duha[^\n]*\n)    pendingSheikh: true\n/, '$1'))().habits.find((habit) => habit.key === 'duha')?.makeup;
    expect(approved?.lineAr).toMatch(/^إن فاتتك الضحى/);
    expect(approved).not.toHaveProperty('suggested');
  });

  it('serves no question, no waiting text and no held line', () => {
    const served = JSON.stringify(practiceCatalog());
    const waiting = [...rows('habits'), ...rows('returns')].filter((row) => row['pendingSheikh'] === true);
    for (const row of [...waiting, ...rows('heldSins')]) {
      expect(served).not.toContain(row['sheikhQuestion']);
      if (row['lineAr'] !== undefined) expect(served).not.toContain(row['lineAr']);
    }
    expect(served).not.toContain('nawawi-');
  });

  it('a sin has a return, never a make-up; a waiting one gets no suggestion, a held one nothing', () => {
    const offer = (sinSlug: string) => returnOffer(sinReturns, { sinSlug, category: 'haqq_allah' });
    expect(offer('tanammur')).toMatchObject({ lineAr: 'اتركه الآن واندم واعزم ألّا تعود.', choices: ['smile', ...sinReturns.choices] });
    expect(offer('riba')?.choices).toEqual(sinReturns.choices);
    expect(offer('qat-al-rahim')?.lineAr).toBe('إن قطعت قريبًا فاتصل به اليوم.');
    for (const sin of ['tark-as-salah', 'iftar-ramadan', 'tark-hajj', 'man-zakah', 'qatl', 'shirk']) expect(offer(sin), sin).toBeNull();
    expect(offer('own:abc')?.choices).toEqual(sinReturns.choices);
    // A wrong done to someone: his right is given back, and no deed is offered in its place.
    expect(returnOffer(sinReturns, { sinSlug: 'ghibah', category: 'haqq_ibad' })).toBeNull();
  });

  it('every sin a program is offered for is either answered or held', () => {
    const named = new Set([...rows('returns'), ...rows('heldSins')].map((row) => row['sin'] as string));
    const missing = Object.values(sinPrograms.tracks).flat().filter((slug) => isOfferedSin(sinTrackOf(sinPrograms.tracks, slug)) && !named.has(slug));
    // «القتل»: no deed is proposed after it, and the review lists it nowhere.
    expect(missing).toEqual(['qatl']);
  });

  it('rejects a mistake with the row it is in', () => {
    expect(build(makeUpText.replace('  - key: smile\n', '  - key: smiles\n'))).toThrow('habits.smiles: is not a habit');
    expect(build(makeUpText.replace('substitutes: [salam]', 'substitutes: [nothing]'))).toThrow('substitute "nothing"');
    expect(build(makeUpText.replace('until: { event: next-dhuhr }', 'until: { event: noon }'))).toThrow('until must be');
    expect(build(makeUpText.replace('suggested: smile', 'suggested: frown'))).toThrow('"frown" is not a habit');
    expect(build(makeUpText.replace('    pendingSheikh: true', '    pendingSheikh: false'))).toThrow('pendingSheikh must be true');
  });
});
