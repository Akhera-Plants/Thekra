'use client';

import { useTranslations } from 'next-intl';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { BETA_NOTES_UI_ATTR } from '@/lib/beta-notes/constants';
import type { IAnchorBox, IPlacedPin } from '@/lib/beta-notes/types';
import { cn } from '@/lib/utils';

const PIN_SIZE = 26;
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
            top: pin.box.top - PIN_SIZE / 2,
            left: (isRtl ? pin.box.left + pin.box.width : pin.box.left) - PIN_SIZE / 2,
            width: PIN_SIZE,
            height: PIN_SIZE,
          }}
          className={cn(
            'pointer-events-auto absolute flex items-center justify-center rounded-full text-xs font-medium tabular-nums',
            'bg-primary text-primary-foreground shadow-[0_0_0_2px_var(--background),0_4px_12px_-4px_var(--overlay-shadow)]',
            'transition-transform duration-150 hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            pin.isActive && 'scale-110 ring-2 ring-primary/40',
          )}
        >
          <FormattedNumber value={pin.number} />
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
