'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { setHeartPrefs } from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { Switch as KitSwitch } from '@/components/shared/kit/switch';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { updateHeart } from '@/lib/practice/heart-store';
import { useFocusOnChange } from '../../hooks/useFocusOnChange';
import { useHeart } from '../../hooks/useHeart';
import { ConsistencyCard, HabitLoopCard } from '../hub/HabitCards';

interface IFirstHabitFinishProps {
  /** The two cards on how a habit takes root; false for people's rights, which are not measured: they wait for another habit. */
  hasCards: boolean;
  onDone: () => void;
}

/** After the FIRST habit: the two switches «نية اليوم» and «المحاسبة المسائية» (opt-in) and, once, two short cards. */
export function FirstHabitFinish({ hasCards, onDone }: IFirstHabitFinishProps) {
  const t = useTranslations('practice.onboarding');
  const heart = useHeart();
  const headingRef = useFocusOnChange<HTMLHeadingElement>('finish');
  return (
    <section className="flex flex-col gap-6" aria-labelledby="setup-finish-title">
      <h2 id="setup-finish-title" ref={headingRef} tabIndex={-1} className="text-2xl font-medium focus:outline-none">
        {t('finishTitle')}
      </h2>
      <p className="text-muted-foreground">{t('finishLead')}</p>
      <ul className="auto-grid divide-y divide-border border-b border-border lg:gap-x-10 lg:divide-y-0">
        <Switch label={t('intention')} hint={t('intentionHint')} checked={heart?.prefs.intention ?? false} onChange={(on) => updateHeart((h) => setHeartPrefs(h, { intention: on }))} />
        <Switch label={t('evening')} hint={t('eveningHint')} checked={heart?.prefs.eveningReview ?? false} onChange={(on) => updateHeart((h) => setHeartPrefs(h, { eveningReview: on }))} />
      </ul>
      {hasCards && heart && !heart.prefs.cardsSeen ? (
        <div className="auto-grid gap-4 [--auto-grid-min:24rem]">
          <HabitLoopCard />
          <ConsistencyCard />
        </div>
      ) : null}
      <Button
        className="self-start"
        icon={<DirectionalArrow />}
        iconPosition="end"
        onClick={() => {
          if (hasCards) updateHeart((h) => setHeartPrefs(h, { cardsSeen: true }));
          onDone();
        }}
      >
        {t('done')}
      </Button>
    </section>
  );
}

function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  const hintId = useId();
  const labelId = useId();
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="flex min-w-0 flex-col gap-1">
        <span id={labelId} className="text-base">
          {label}
        </span>
        <p id={hintId} className="text-sm leading-7 text-muted-foreground">
          {hint}
        </p>
      </div>
      <KitSwitch aria-labelledby={labelId} aria-describedby={hintId} checked={checked} onCheckedChange={onChange} className="-mt-1.5" />
    </li>
  );
}
