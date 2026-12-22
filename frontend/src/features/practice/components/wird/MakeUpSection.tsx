'use client';

import { useState, type ReactNode } from 'react';
import { Undo2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  addDays,
  isSlipsPlan,
  MAKE_UP_TEXTS,
  markMadeUp,
  markReturned,
  RIGHT_GIVEN,
  unmarkMadeUp,
  updatePlan,
  type LocalDate,
  type MadeUp,
  type Plan,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatGregorian } from '@/lib/practice/format';
import { updateStore } from '@/lib/practice/local-store';
import type { MissedDay } from '@/lib/practice/make-up';
import type { PracticeHabit } from '@/lib/types/practice';
import { EvidenceButton } from '../EvidenceButton';
import { ChoiceChips } from '../steps/Chips';

/** Long enough to read what became of the day, and to take it back. */
export const MESSAGE_MS = 8000;

type HabitMap = ReadonlyMap<string, PracticeHabit>;

function useHabitTitle(habits: HabitMap): (key: string) => string | null {
  const english = useLocale() === 'en';
  return (key) => {
    const habit = habits.get(key);
    return habit ? (english ? habit.titleEn : habit.titleAr) : null;
  };
}

interface IReturnChoicesProps {
  legend: ReactNode;
  /** Habit keys, the first one proposed first. */
  choices: readonly string[];
  habits: HabitMap;
  /** The deed was done. */
  onDone: (by: string) => void;
}

/** Another good deed after a slip: the member chooses one of a few and says «فعلته». */
export function ReturnChoices({ legend, choices, habits, onDone }: IReturnChoicesProps) {
  const lang = useLocale() === 'en' ? 'en' : 'ar';
  const titleOf = useHabitTitle(habits);
  const [by, setBy] = useState<string | null>(null);
  const options = choices.flatMap((key) => {
    const label = titleOf(key);
    return label ? [{ value: key, label }] : [];
  });
  if (options.length === 0) return null;
  return (
    <div className="flex flex-col items-start gap-3">
      <ChoiceChips legend={legend} options={options} value={by} onChange={setBy} />
      <Button disabled={by === null} onClick={() => (by === null ? undefined : onDone(by))}>
        {MAKE_UP_TEXTS[lang].done}
      </Button>
    </div>
  );
}

interface IMakeUpSectionProps {
  plan: Plan;
  title: string;
  missed: MissedDay;
  habits: HabitMap;
  today: LocalDate;
  onDone: () => void;
}

/**
 * The last missed day of a habit (owner, round 10, in place of «اقضِ ما فاتك»): the catalog's line with its texts, then
 * «عوّضها» while the act may still be done, or another good deed for a day that stays a slip. Which of the two, and
 * until when, is practice-core's.
 */
export function MakeUpSection({ plan, title, missed, habits, today, onDone }: IMakeUpSectionProps) {
  const t = useTranslations('practice.hub.fix');
  const tToday = useTranslations('practice.today');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const { date, offered, end, evidence } = missed;
  const line = locale === 'en' ? missed.lineEn : missed.lineAr;

  function save(change: (store: Parameters<typeof markMadeUp>[0], p: Plan) => Plan, message: string) {
    updateStore((s) => updatePlan(s, plan.id, (p) => change(s, p)));
    toast.success(message, {
      duration: MESSAGE_MS,
      action: { label: tToday('undo'), onClick: () => updateStore((s) => updatePlan(s, plan.id, (p) => unmarkMadeUp(p, date))) },
    });
    onDone();
  }

  return (
    <section className="flex flex-col items-start gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-medium">
          <MissedDate date={date} today={today} />
        </h3>
        {offered.kind === 'later' && !offered.isOpen ? (
          <p className="text-base leading-8">{t('makeUpLate')}</p>
        ) : (
          <>
            {line ? <p className="text-base leading-8">{line}</p> : null}
            {end ? (
              <p className="text-sm leading-7 text-muted-foreground">
                {end.key === 'date' ? t('makeUpEnd.date', { date: formatGregorian(end.date, locale, true) }) : t(`makeUpEnd.${end.key}`)}
              </p>
            ) : null}
          </>
        )}
      </div>
      <EvidenceButton ids={evidence} deed={title} />
      {offered.kind === 'later' ? (
        <Button onClick={() => save((s, p) => markMadeUp(s, p, date, { on: offered.on, today }), t('madeUp'))}>{t('makeUp')}</Button>
      ) : (
        <ReturnChoices
          legend={t(isSlipsPlan(plan) ? 'returnDeed' : 'substitute')}
          choices={offered.substitutes}
          habits={habits}
          onDone={(by) => save((_, p) => markReturned(p, date, { on: today, by, today }), t('returned'))}
        />
      )}
    </section>
  );
}

export function MissedDate({ date, today }: { date: LocalDate; today: LocalDate }) {
  const t = useTranslations('practice.today.editLog');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  if (date === today) return t('today');
  return date === addDays(today, -1) ? t('yesterday') : formatGregorian(date, locale, true);
}

/** «عُد بعمل صالح» on a habit of leaving a sin, once a slip above its target is entered. */
export function SlipReturnButton(props: Omit<IMakeUpSectionProps, 'onDone'>) {
  const t = useTranslations('practice.hub.fix');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" tone="primary" size="sm" onClick={() => setOpen(true)}>
        {t('returnDeed')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('returnDeed')}</DialogTitle>
            <DialogDescription className="leading-7">{props.title}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pe-1">
            <MakeUpSection {...props} onDone={() => setOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface IMadeUpLineProps {
  madeUp: MadeUp;
  habits: HabitMap;
  onUndo?: () => void;
}

/** What a missed day became, in the record: made up on a later day, or a slip followed by a good deed or by giving a right back; «تراجع» while given. */
export function MadeUpLine({ madeUp, habits, onUndo }: IMadeUpLineProps) {
  const t = useTranslations('practice.hub.fix');
  const tRights = useTranslations('practice.rights');
  const tToday = useTranslations('practice.today');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const titleOf = useHabitTitle(habits);
  const deed = madeUp.by === undefined ? null : titleOf(madeUp.by);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm leading-7">
      <p className="min-w-0 flex-1 basis-56">
        {madeUp.by === undefined ? t('madeUp') : madeUp.by === RIGHT_GIVEN ? tRights('given') : t('returned')}
        <span className="block text-muted-foreground">{[deed, formatGregorian(madeUp.on, locale, true)].filter(Boolean).join(' · ')}</span>
      </p>
      {onUndo ? (
        <Button variant="outline" tone="neutral" size="sm" icon={<Undo2 aria-hidden />} onClick={onUndo}>
          {tToday('undo')}
        </Button>
      ) : null}
    </div>
  );
}
