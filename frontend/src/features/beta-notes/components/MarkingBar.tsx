'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/shared/kit/button';
import { BETA_NOTES_UI_ATTR } from '@/lib/beta-notes/constants';

const uiAttr = { [BETA_NOTES_UI_ATTR]: '' };

interface IMarkingBarProps {
  markedCount: number;
  onWrite: () => void;
  onCancel: () => void;
}

/** The bar shown while the tester picks what the note is about. */
export function MarkingBar({ markedCount, onWrite, onCancel }: IMarkingBarProps) {
  const t = useTranslations('betaNotes');
  const hasMarks = markedCount > 0;

  return (
    <div
      {...uiAttr}
      role="status"
      className="fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-lg flex-wrap items-center gap-3 rounded-2xl border border-border bg-popover p-3 ps-4 text-popover-foreground shadow-[0_24px_56px_-18px_var(--overlay-shadow)]"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[0.9375rem] leading-6 font-medium">
          {hasMarks ? t('markedCount', { count: markedCount }) : t('markHint')}
        </p>
        <p className="text-sm leading-6 text-muted-foreground">{t('markHintMore')}</p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" tone="neutral" onClick={onCancel}>
          {t('cancel')}
        </Button>
        <Button disabled={!hasMarks} onClick={onWrite}>
          {t('write')}
        </Button>
      </div>
    </div>
  );
}
