/**
 * «حين تسجّل عملًا» trial (owner 2026-12-19): which of the six ideas answer a tick on this device, so the owner can compare
 * them on real habits and on the preview of «حسابي › حين تسجّل عملًا». Stored on the device only; «دائرة تكتمل مع يومك» and «هدوء عند تمام اليوم»
 * never show together (both answer the day's last tick).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const STORAGE_KEY = 'thekra.logMoment.v1';

export const LOG_MOMENT_IDEAS = ['ink', 'shamsa', 'still', 'fruit', 'wasl', 'moon'] as const;
export type LogMomentIdea = (typeof LOG_MOMENT_IDEAS)[number];
export type LogMomentIdeas = Record<LogMomentIdea, boolean>;

/** The recommended set is on at first, so the trial shows without a visit to settings. */
const DEFAULT_IDEAS: LogMomentIdeas = { ink: true, shamsa: true, still: false, fruit: true, wasl: true, moon: false };

/** Ideas that never show together: turning one on turns the other off. */
const EXCLUSIVE: Partial<Record<LogMomentIdea, LogMomentIdea>> = { shamsa: 'still', still: 'shamsa' };

function parseIdeas(raw: string | null): LogMomentIdeas {
  if (!raw) return DEFAULT_IDEAS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_IDEAS;
    const record = parsed as Record<string, unknown>;
    const ideas = { ...DEFAULT_IDEAS };
    for (const key of LOG_MOMENT_IDEAS) {
      if (typeof record[key] === 'boolean') ideas[key] = record[key];
    }
    if (ideas.shamsa && ideas.still) ideas.still = false;
    return ideas;
  } catch {
    return DEFAULT_IDEAS;
  }
}

interface LogMomentState {
  ideas: LogMomentIdeas;
  setIdea: (idea: LogMomentIdea, on: boolean) => void;
}

export const useLogMomentStore = create<LogMomentState>((set, get) => ({
  ideas: DEFAULT_IDEAS,
  setIdea: (idea, on) => {
    const ideas = { ...get().ideas, [idea]: on };
    const other = EXCLUSIVE[idea];
    if (on && other) ideas[other] = false;
    set({ ideas });
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ideas)).catch(() => undefined);
  },
}));

void AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => useLogMomentStore.setState({ ideas: parseIdeas(raw) }))
  .catch(() => undefined);

/** Whether one idea is on (a selector: a row re-renders only when its own idea changes). */
export function useLogMomentIdea(idea: LogMomentIdea): boolean {
  return useLogMomentStore((s) => s.ideas[idea]);
}
