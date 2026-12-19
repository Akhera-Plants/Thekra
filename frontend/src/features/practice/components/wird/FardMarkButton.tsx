'use client';

import { Check } from 'lucide-react';
import type { FardStatus } from '@thekra/practice-core';
import { cn } from '@/lib/utils';

/**
 * One status of one prayer in «الفرائض»: «أول وقتها», «في وقتها» or «قضاء» (a second tap on the chosen one clears it).
 * The moment a prayer is marked within its time is acknowledged on the button itself, never over the page:
 * - «أول وقتها»: the button fills, the label lifts, the check grows, five short rays rise from it (on the side away
 *   from the words) and a ring widens round the button (about 0.7 s, feedback.css «fard-mark»).
 * - «في وقتها»: the check grows with a small settle of the label (about 0.25 s).
 * - «قضاء»: no celebration, only the chosen state (no praise and no blame).
 * Under reduced motion nothing moves: the chosen state alone (filled for «أول وقتها») tells them apart. No sound.
 * `celebrateTap` counts the taps on this prayer's row; a new tap replays the moment by remounting the inner span (the
 * button keeps its focus).
 */
interface IFardMarkButtonProps {
  status: FardStatus;
  label: string;
  selected: boolean;
  celebrateTap: number | null;
  onPress: (status: FardStatus) => void;
}

/** The five rays (their angles are set in feedback.css by position). */
const RAYS = ['r1', 'r2', 'r3', 'r4', 'r5'] as const;

const SELECTED_TONE: Record<FardStatus, string> = {
  early: 'border-primary bg-primary font-medium text-primary-foreground',
  onTime: 'border-primary bg-secondary font-medium text-primary-text',
  qada: 'border-foreground bg-background font-medium text-foreground',
};

export function FardMarkButton({ status, label, selected, celebrateTap, onPress }: IFardMarkButtonProps) {
  const celebrating = selected && celebrateTap !== null && status !== 'qada';
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onPress(status)}
      data-status={status}
      className={cn(
        'fard-mark touch-44 relative inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm transition-colors duration-200',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none',
        selected ? SELECTED_TONE[status] : 'border-border hover:bg-muted',
      )}
    >
      <span key={celebrating ? `label-${celebrateTap}` : 'label'} className="fard-mark__label inline-flex items-center gap-1.5" data-celebrate={celebrating ? status : undefined}>
        {selected ? (
          <span className="fard-mark__check relative inline-flex">
            <Check aria-hidden className="size-4" strokeWidth={2.4} />
            {celebrating && status === 'early' ? (
              <span aria-hidden className="fard-mark__rays">
                {RAYS.map((ray) => (
                  <i key={ray} className="fard-mark__ray" />
                ))}
              </span>
            ) : null}
          </span>
        ) : null}
        {label}
      </span>
      {celebrating && status === 'early' ? <span key={`ring-${celebrateTap}`} aria-hidden className="fard-mark__ring" /> : null}
    </button>
  );
}
