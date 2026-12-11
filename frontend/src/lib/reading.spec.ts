import { describe, expect, it } from 'vitest';
import type { ReadMark } from '@thekra/practice-core';
import { latestReadIds } from './reading';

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
