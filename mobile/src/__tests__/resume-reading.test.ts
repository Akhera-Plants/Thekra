/**
 * «تابع من حيث توقفت» (Samah's notes, 2026-12): the last text opened per list is kept on the device (merged with what
 * was stored, never overwriting it before it is read), forgotten per list and wiped (a change begun before the wipe is
 * dropped); the jump finds a text
 * in the topic sections in `SectionList.scrollToLocation` terms.
 */
import { buildTopicSections, sectionLocation } from '../lib/topics';
import type { QuoteDto, TopicText } from '../lib/types/api';

const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStorage.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockStorage.delete(k);
  }),
}));

import { READING_SPOTS_KEY, useReadingSpotsStore } from '../lib/stores/reading-spots-store';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const stored = () => JSON.parse(mockStorage.get(READING_SPOTS_KEY) ?? '[]') as { list: string; quoteId: string }[];

describe('reading spots on the device', () => {
  it('keeps what was stored when a text is opened before the store is read, then forgets and wipes', async () => {
    mockStorage.set(READING_SPOTS_KEY, JSON.stringify([{ list: 'deed:salah', quoteId: A, at: '2026-12-01T10:00:00.000Z' }]));
    useReadingSpotsStore.getState().remember('branch:12', B);
    await flush();
    await flush();
    expect(stored().map((s) => [s.list, s.quoteId])).toEqual([
      ['deed:salah', A],
      ['branch:12', B],
    ]);

    useReadingSpotsStore.getState().remember('branch:12', C);
    await flush();
    expect(useReadingSpotsStore.getState().spots.find((s) => s.list === 'branch:12')?.quoteId).toBe(C);

    useReadingSpotsStore.getState().forget('deed:salah');
    await flush();
    expect(stored().map((s) => s.list)).toEqual(['branch:12']);

    await useReadingSpotsStore.getState().wipe();
    expect(mockStorage.has(READING_SPOTS_KEY)).toBe(false);
    expect(useReadingSpotsStore.getState().spots).toEqual([]);
  });
});

describe('a wipe', () => {
  it('drops a change begun before it, so a late write cannot bring the spots back', async () => {
    mockStorage.clear();
    await useReadingSpotsStore.getState().wipe();
    useReadingSpotsStore.setState({ isHydrated: false });
    useReadingSpotsStore.getState().remember('branch:7', A); // waits for the stored spots to be read
    await useReadingSpotsStore.getState().wipe();
    await flush();
    await flush();
    expect(mockStorage.has(READING_SPOTS_KEY)).toBe(false);
    expect(useReadingSpotsStore.getState().spots).toEqual([]);
  });
});

describe('sectionLocation', () => {
  const text = (id: string): TopicText => ({ link: { id: `l-${id}`, relevanceScore: null, note: null }, quote: { id } as QuoteDto });
  const sections = buildTopicSections([{ items: [text('a'), text('b')], companion: { items: [text('c')] } }], {
    sectioned: true,
    ownTitle: 'own',
    companionTitle: 'companion',
    groupTitle: () => '',
  });

  it('counts the section header as item 0', () => {
    expect(sectionLocation(sections, 'a')).toEqual({ sectionIndex: 0, itemIndex: 1 });
    expect(sectionLocation(sections, 'B')).toEqual({ sectionIndex: 0, itemIndex: 2 });
    expect(sectionLocation(sections, 'c')).toEqual({ sectionIndex: 1, itemIndex: 1 });
  });

  it('is null for a text not loaded', () => {
    expect(sectionLocation(sections, 'z')).toBeNull();
  });
});
