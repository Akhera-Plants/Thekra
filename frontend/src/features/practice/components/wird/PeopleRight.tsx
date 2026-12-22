'use client';

import { useCallback, useState } from 'react';
import { Check, HeartHandshake } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  clearSlips,
  isDayEditable,
  logSlips,
  madeUpOn,
  markRightGiven,
  peopleRightDay,
  rightToGive,
  unmarkMadeUp,
  updatePlan,
  type LocalDate,
  type Plan,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { updateStore } from '@/lib/practice/local-store';
import type { PracticeHabit } from '@/lib/types/practice';
import { cn } from '@/lib/utils';
import { usePracticeCatalog } from '../../hooks/usePracticeCatalog';
import { IconLead, RowShell } from '../hub/AgendaRows';
import { RulingQuote } from '../PeopleRightsRuling';
import { usePlanWords } from '../plan-words';
import { MadeUpLine, MESSAGE_MS, MissedDate } from './MakeUpSection';

/** The two states of a day (`peopleRightDay`), and what `logSlips` holds for each. How many times is never asked. */
const DAY_STATES = { clear: 0, happened: 1 } as const;
type RightDay = keyof typeof DAY_STATES;

interface IRightDayChoiceProps {
  plan: Plan;
  title: string;
  date: LocalDate;
  today: LocalDate;
  isDisabled?: boolean;
  onAnswered?: () => void;
}

/** «سلمتُ منه» or «وقعتُ فيه» (owner, round 10): what a day of people's rights holds. A tap on the chosen one takes it back. */
export function RightDayChoice({ plan, title, date, today, isDisabled = false, onAnswered }: IRightDayChoiceProps) {
  const t = useTranslations('practice.rights');
  const chosen = peopleRightDay(plan, date);
  const choose = (state: RightDay) => {
    updateStore((s) => updatePlan(s, plan.id, (p) => (chosen === state ? clearSlips(p, date) : logSlips(p, date, DAY_STATES[state], today))));
    onAnswered?.();
  };
  return (
    <div role="group" aria-label={title} className="flex flex-wrap gap-2">
      {(Object.keys(DAY_STATES) as RightDay[]).map((state) => (
        <Button
          key={state}
          variant="outline"
          tone="neutral"
          size="sm"
          aria-pressed={chosen === state}
          disabled={isDisabled}
          icon={chosen === state ? <Check aria-hidden /> : undefined}
          className={cn(chosen === state && 'border-primary bg-secondary text-primary-text')}
          onClick={() => choose(state)}
        >
          {t(state)}
        </Button>
      ))}
    </div>
  );
}

/** What is owed to the one who was wronged: an-Nawawi's condition word for word, then «أدّيتُ ما استطعت من حقه». */
export function RightOwed({ onGive }: { onGive: () => void }) {
  const t = useTranslations('practice.rights');
  const common = usePracticeCatalog().data?.sinPrograms.common;
  const ruling = common?.peopleRightsCondition ?? common?.peopleRightsRuling;
  return (
    <div className="flex flex-col items-start gap-4">
      {ruling ? <RulingQuote ruling={ruling} /> : null}
      <Button className="button-wrap" onClick={onGive}>
        {t('give')}
      </Button>
    </div>
  );
}

/** «ما عليك لصاحب الحق»: shown while a day it happened on is not answered yet by giving what the member can. */
export function RightOwedButton({ plan, title, today }: { plan: Plan; title: string; today: LocalDate }) {
  const t = useTranslations('practice.rights');
  const tToday = useTranslations('practice.today');
  const [open, setOpen] = useState(false);
  const date = rightToGive(plan, today);
  const handleGive = useCallback(() => {
    if (date === null) return;
    updateStore((s) => updatePlan(s, plan.id, (p) => markRightGiven(p, date, { on: today, today })));
    setOpen(false);
    toast.success(t('given'), {
      duration: MESSAGE_MS,
      action: { label: tToday('undo'), onClick: () => updateStore((s) => updatePlan(s, plan.id, (p) => unmarkMadeUp(p, date))) },
    });
  }, [date, plan.id, today, t, tToday]);
  if (date === null) return null;
  return (
    <>
      <div className="flex flex-col items-start gap-1">
        {/* An earlier day is named, so the button never reads as today's once today's right is given. */}
        {date === today ? null : (
          <p className="text-sm leading-6 text-muted-foreground">
            <MissedDate date={date} today={today} />
          </p>
        )}
        <Button variant="outline" tone="primary" size="sm" onClick={() => setOpen(true)}>
          {t('owed')}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('owed')}</DialogTitle>
            <DialogDescription className="leading-7">
              {title} · <MissedDate date={date} today={today} />
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pe-1">
            <RightOwed onGive={handleGive} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** A day of people's rights as the member enters it: its two states, then what he gave of the right, with «تراجع». */
export function RightDayEntry({ habits, ...choice }: IRightDayChoiceProps & { habits: ReadonlyMap<string, PracticeHabit> }) {
  const { plan, date, today } = choice;
  const given = madeUpOn(plan, date);
  const handleUndo = useCallback(() => updateStore((s) => updatePlan(s, plan.id, (p) => unmarkMadeUp(p, date))), [plan.id, date]);
  return (
    <div className="flex flex-col gap-3">
      <RightDayChoice {...choice} />
      {given ? <MadeUpLine madeUp={given} habits={habits} onUndo={isDayEditable(given.on, today) ? handleUndo : undefined} /> : null}
    </div>
  );
}

interface IRightRowProps {
  plan: Plan;
  habit: PracticeHabit | undefined;
  /** The row's day. */
  date: LocalDate;
  today: LocalDate;
  isEnabled: boolean;
  habits: ReadonlyMap<string, PracticeHabit>;
}

/** A habit of leaving a wrong done to people, on the day's list: no count, no target, no streak (owner, 2026-12-22). */
export function RightRow({ plan, habit, date, today, isEnabled, habits }: IRightRowProps) {
  const words = usePlanWords(plan, habit);
  return (
    <RowShell
      lead={
        <IconLead>
          <HeartHandshake />
        </IconLead>
      }
      href={`/practice/habits/${plan.id}`}
      title={
        <span lang={words.titleLang} dir={words.titleLang ? 'rtl' : undefined}>
          {words.title}
        </span>
      }
      undo={
        <div className="flex flex-col gap-3 ps-[3.25rem]">
          <RightDayEntry plan={plan} title={words.title} date={date} today={today} isDisabled={!isEnabled} habits={habits} />
          {date === today ? <RightOwedButton plan={plan} title={words.title} today={today} /> : null}
        </div>
      }
    />
  );
}
