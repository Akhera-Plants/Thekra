'use client';

import { useTranslations } from 'next-intl';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { BETA_NOTES_UI_ATTR } from '@/lib/beta-notes/constants';
import type { IAnchorBox, IPlacedPin } from '@/lib/beta-notes/types';
import { cn } from '@/lib/utils';

const PIN_SIZE = 26;
/** The tap target around the pin (a 26px mark stays small over the page; the finger gets 44). */
const PIN_TARGET = 44;
const uiAttr = { [BETA_NOTES_UI_ATTR]: '' };

interface INoteMarksProps {
  pins: IPlacedPin[];
  /** Outlines: the elements picked for the note being written, and the one under the mouse. */
  outlines: IAnchorBox[];
  hoverBox: IAnchorBox | null;
  isRtl: boolean;
}

/** Pins and outlines, laid out in document coordinates so they move with the page while it scrolls. */
export function NoteMarks({ pins, outlines, hoverBox, isRtl }: INoteMarksProps) {
  const t = useTranslations('betaNotes');
  // A pin at the very edge of the page stays inside the screen (round 9, ر14).
  const maxLeft = document.documentElement.clientWidth - PIN_TARGET;

  return (
    <div {...uiAttr} className="pointer-events-none absolute top-0 left-0 z-40 h-0 w-0">
      {hoverBox ? <Outline box={hoverBox} isDashed /> : null}
      {outlines.map((box) => (
        <Outline key={`${box.top}-${box.left}-${box.width}`} box={box} />
      ))}
      {pins.map((pin) => (
        <button
          key={pin.key}
          type="button"
          onClick={pin.onOpen}
          aria-label={t('pin', { number: pin.number })}
          style={{
            top: pin.box.top - PIN_TARGET / 2,
            left: Math.min(Math.max((isRtl ? pin.box.left + pin.box.width : pin.box.left) - PIN_TARGET / 2, 0), maxLeft),
            width: PIN_TARGET,
            height: PIN_TARGET,
          }}
          className="group pointer-events-auto absolute flex items-center justify-center rounded-full focus-visible:outline-none"
        >
          <span
            style={{ width: PIN_SIZE, height: PIN_SIZE }}
            className={cn(
              'flex items-center justify-center rounded-full border border-primary text-xs font-medium tabular-nums',
              'bg-primary text-primary-foreground shadow-[0_0_0_2px_var(--background),0_4px_12px_-4px_var(--overlay-shadow)]',
              'transition-transform duration-150 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-ring',
              pin.isActive && 'scale-110 ring-2 ring-primary/40',
            )}
          >
            <FormattedNumber value={pin.number} />
          </span>
        </button>
      ))}
    </div>
  );
}

function Outline({ box, isDashed = false }: { box: IAnchorBox; isDashed?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ top: box.top - 3, left: box.left - 3, width: box.width + 6, height: box.height + 6 }}
      className={cn(
        'absolute rounded-md border-2 border-primary',
        isDashed ? 'border-dashed bg-transparent' : 'bg-primary/10',
      )}
    />
  );
}
