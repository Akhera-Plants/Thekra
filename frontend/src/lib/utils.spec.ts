import { describe, expect, it, vi } from 'vitest';
import { createSingleFlight } from './utils';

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
