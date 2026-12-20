'use client';

import { Check } from 'lucide-react';
import type { FardStatus } from '@thekra/practice-core';
import { cn } from '@/lib/utils';

/**
 * One status of one prayer in «الفرائض»: «أول وقتها», «في وقتها» or «قضاء» (a second tap on the chosen one clears it).
 * The moment a prayer is marked within its time is acknowledged on the button (feedback.css «fard-mark»):
 * - «في وقتها»: the label lifts, the check grows, five short rays rise from it (on the side away from the words) and a
 *   ring widens round the button (about 0.7 s).
 * - «أول وقتها» (owner, 2026-12-19: more than what is asked, so a bigger moment): light fills the button from the check,
 *   seven longer rays leave it and two rings widen one after the other (about 1.1 s). The row answers too (FardSection:
 *   a light crossing the row, the prayer's icon, the verse under it).
 * - «قضاء»: no celebration, only the chosen state (no praise and no blame).
 * Under reduced motion nothing moves: the chosen state alone (filled for «أول وقتها») tells them apart. No sound.
 * `celebrateTap` counts the taps on this prayer's row; a new tap replays the moment by remounting the inner spans (the
 * button keeps its focus).
 */
interface IFardMarkButtonProps {
  status: FardStatus;
  label: string;
  selected: boolean;
  celebrateTap: number | null;
  onPress: (status: FardStatus) => void;
}

/** The rays of each moment (their angles are set in feedback.css by position). */
const RAYS: Record<'early' | 'onTime', readonly string[]> = {
  onTime: ['r1', 'r2', 'r3', 'r4', 'r5'],
  early: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'],
};

const SELECTED_TONE: Record<FardStatus, string> = {
  early: 'border-primary bg-primary font-medium text-primary-foreground',
  onTime: 'border-primary bg-secondary font-medium text-primary-text',
  qada: 'border-foreground bg-background font-medium text-foreground',
};

export function FardMarkButton({ status, label, selected, celebrateTap, onPress }: IFardMarkButtonProps) {
  const celebrating = selected && celebrateTap !== null && status !== 'qada' ? status : null;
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
      {celebrating === 'early' ? <span key={`flash-${celebrateTap}`} aria-hidden className="fard-mark__flash" /> : null}
      <span key={celebrating ? `label-${celebrateTap}` : 'label'} className="fard-mark__label relative inline-flex items-center gap-1.5" data-celebrate={celebrating ?? undefined}>
        {selected ? (
          <span className="fard-mark__check relative inline-flex">
            <Check aria-hidden className="size-4" strokeWidth={2.4} />
            {celebrating ? (
              <span aria-hidden className="fard-mark__rays" data-kind={celebrating}>
                {RAYS[celebrating].map((ray) => (
                  <i key={ray} className="fard-mark__ray" />
                ))}
              </span>
            ) : null}
          </span>
        ) : null}
        {label}
      </span>
      {celebrating ? <span key={`ring-${celebrateTap}`} aria-hidden className="fard-mark__ring" /> : null}
      {celebrating === 'early' ? <span key={`ring2-${celebrateTap}`} aria-hidden className="fard-mark__ring fard-mark__ring--second" /> : null}
    </button>
  );
}
