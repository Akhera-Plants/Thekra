'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  firstMilestone,
  lastMilestone,
  methodConfig,
  milestoneNews,
  PROGRAM_RELAPSE_REASONS,
  programRunStatus,
  restartProgramRun,
  type RelapseReason,
  type SinProgram,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDigits } from '@/lib/format/digits';
import { updateStore } from '@/lib/practice/local-store';
import { ChoiceChips } from '../steps/Chips';

interface IProgramMethodNoticeProps {
  program: SinProgram;
  /** The sin's name, shown only here inside the unlocked program. */
  title: string;
  today: string;
}

/**
 * «منهجية الزلّات» on a «تخفّف» program: a relapse asks to start a new count (with its reason), and a milestone reached
 * this week is said once. The rules are practice-core's ({@link programRunStatus}).
 */
export function ProgramMethodNotice({ program, title, today }: IProgramMethodNoticeProps) {
  const t = useTranslations('practice.method');
  const status = programRunStatus(program, today);
  const milestone = milestoneNews(status, today);
  if (!status || (!status.relapse && milestone === null)) return null;
  const config = methodConfig();
  const milestoneKey = milestone === lastMilestone(config) ? 'programLast' : milestone === firstMilestone(config) ? 'first' : 'programMiddle';
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3" aria-live="polite">
      {status.relapse ? (
        <>
          <p className="text-base leading-8">{t(`relapse.${status.relapse.cause}`, { n: formatDigits(config.consecutiveSlips), count: config.consecutiveSlips })}</p>
          <ProgramRelapseDialog program={program} title={title} today={today} />
        </>
      ) : (
        <p className="text-base leading-8">{t(`milestone.${milestoneKey}`, { n: formatDigits(milestone ?? 0) })}</p>
      )}
    </section>
  );
}

function ProgramRelapseDialog({ program, title, today }: IProgramMethodNoticeProps) {
  const t = useTranslations('practice.method.relapse');
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<RelapseReason | null>(null);

  function handleStart() {
    updateStore((store) => ({
      ...store,
      programs: store.programs.map((p) => (p.sinSlug === program.sinSlug ? restartProgramRun(p, today, reason ?? undefined) : p)),
    }));
    setIsOpen(false);
    toast.success(t('started'));
  }

  return (
    <>
      <Button variant="outline" className="self-start" icon={<RotateCcw aria-hidden />} onClick={() => setIsOpen(true)}>
        {t('open')}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="flex max-h-[min(40rem,calc(100dvh-3rem))] flex-col gap-4 overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title', { title })}</DialogTitle>
            <DialogDescription className="leading-7">{t('lead')}</DialogDescription>
          </DialogHeader>
          <ChoiceChips
            legend={t('reason')}
            options={PROGRAM_RELAPSE_REASONS.map((r) => ({ value: r, label: t(`reasons.${r}`) }))}
            value={reason}
            onChange={setReason}
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" tone="neutral" onClick={() => setIsOpen(false)}>
              {t('later')}
            </Button>
            <Button onClick={handleStart}>{t('start')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
