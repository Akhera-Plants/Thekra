import type { ReadMark } from '@thekra/practice-core';

/**
 * Texts per page on a topic reader: the first (server) page and every «show more». Small enough
 * for a fast first paint, large enough that most themes fit on one page.
 */
export const TOPIC_PAGE_SIZE = 20;

export interface ReadingPiece {
  id: string;
}

/** Reader mode: a warning, then its reward, then the next warning. */
export function interleaveReading<T extends ReadingPiece>(warning: T[], reward: T[]): T[] {
  const count = Math.max(warning.length, reward.length);
  const items: T[] = [];
  for (let index = 0; index < count; index += 1) {
    const left = warning[index];
    const right = reward[index];
    if (left) items.push(left);
    if (right) items.push(right);
  }
  return items;
}

/** «المقروء»: the ids of every text marked read, the latest mark first. */
export function latestReadIds(reads: readonly ReadMark[] | undefined): string[] {
  return (reads ?? [])
    .filter((mark) => mark.read)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map((mark) => mark.quoteId);
}

/**
 * The read filter's empty line («قرأت كل ما ظهر هنا») says something only about a list that loaded: never while it
 * loads or after it failed, where the error says what happened (round 9, و8).
 */
export function isReadFilterEmpty(state: { filterOn: boolean; shown: number; busy: boolean; failed: boolean }): boolean {
  return state.filterOn && state.shown === 0 && !state.busy && !state.failed;
}
