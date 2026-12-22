import { describe, expect, it, vi } from 'vitest';
import { createSingleFlight, hiddenEnds } from './utils';

describe('createSingleFlight', () => {
  it('runs a double click once', async () => {
    const run = createSingleFlight();
    let release!: () => void;
    const task = vi.fn(() => new Promise<string>((resolve) => (release = () => resolve('saved'))));
    const first = run(task);
    const second = run(task);
    release();
    expect(await first).toBe('saved');
    expect(await second).toBeUndefined();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('runs again once the first finished, even after it failed', async () => {
    const run = createSingleFlight();
    await expect(run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(await run(() => Promise.resolve(2))).toBe(2);
  });

  it('keeps keys apart', async () => {
    const run = createSingleFlight();
    const task = vi.fn(() => Promise.resolve(true));
    await Promise.all([run(task, 'a'), run(task, 'b')]);
    expect(task).toHaveBeenCalledTimes(2);
  });
});

describe('hiddenEnds', () => {
  it('shows the far end only while the row is at its start', () => {
    expect(hiddenEnds({ scrollLeft: 0, scrollWidth: 600, clientWidth: 390 })).toEqual({ start: false, end: true });
  });
  it('reads a right-to-left row (negative scrollLeft) the same way', () => {
    expect(hiddenEnds({ scrollLeft: -210, scrollWidth: 600, clientWidth: 390 })).toEqual({ start: true, end: false });
    expect(hiddenEnds({ scrollLeft: -100, scrollWidth: 600, clientWidth: 390 })).toEqual({ start: true, end: true });
  });
  it('hides nothing when the row fits', () => {
    expect(hiddenEnds({ scrollLeft: 0, scrollWidth: 390, clientWidth: 390 })).toEqual({ start: false, end: false });
  });
});
