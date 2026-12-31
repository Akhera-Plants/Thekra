import { describe, expect, it } from 'vitest';
import type { ReadMark } from '@thekra/practice-core';
import { isReadFilterEmpty, latestReadIds } from './reading';

const mark = (quoteId: string, read: boolean, updatedAt: string): ReadMark => ({ quoteId, read, updatedAt });

describe('latestReadIds («المقروء»)', () => {
  it('lists only the texts marked read, the latest mark first', () => {
    const reads = [
      mark('a', true, '2026-12-01T10:00:00.000Z'),
      mark('b', false, '2026-12-03T10:00:00.000Z'),
      mark('c', true, '2026-12-02T10:00:00.000Z'),
    ];
    expect(latestReadIds(reads)).toEqual(['c', 'a']);
  });

  it('is empty without marks and leaves its input as it was', () => {
    expect(latestReadIds(undefined)).toEqual([]);
    const reads = [mark('a', true, '2026-12-01T10:00:00.000Z'), mark('b', true, '2026-12-02T10:00:00.000Z')];
    latestReadIds(reads);
    expect(reads.map((m) => m.quoteId)).toEqual(['a', 'b']);
  });
});

describe('isReadFilterEmpty (و8)', () => {
  const base = { filterOn: true, shown: 0, busy: false, failed: false };
  it('says «all read» only for a list that loaded and left nothing', () => {
    expect(isReadFilterEmpty(base)).toBe(true);
    expect(isReadFilterEmpty({ ...base, shown: 2 })).toBe(false);
    expect(isReadFilterEmpty({ ...base, filterOn: false })).toBe(false);
  });
  it('stays silent while the list loads or after it failed', () => {
    expect(isReadFilterEmpty({ ...base, busy: true })).toBe(false);
    expect(isReadFilterEmpty({ ...base, failed: true })).toBe(false);
  });
});
