/**
 * «حال يومي» (owner round 6, C-01r; replaces the round-5 switches «يومي ثقيل» / «عذر»): one small outlined control
 * that names the day's state when it is not a normal day, and opens a list — يوم عادي · مرض شديد · انشغالات طارئة ·
 * سفر — each with its one-line effect. «مانع شرعي» is not in it: it is a woman's own, on «فرائضي» (ShariExcuse.tsx). Choosing applies practice-core `setDayState` (the data meaning of the old
 * switches is kept: sick/travel are excused days, busy is the one-day ebb), and an excuse (illness, travel) turns the sheet
 * to its own message, then the excuse message with its hadith (owner round 10); any other state closes it with its message. A hard state
 * makes every habit ask its «القدر الأدنى» (`requiredOnDay`); the «اليوم» tab then shows the gentle line. When a state
 * is on, the control takes the selected look and a check, so «on» does not rest on the label alone. Hidden without a
 * habit.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CloudSun } from 'lucide-react-native';
import { DAY_STATE_INFO, dayStateOn, dayStatesFor, setDayState, type DayState as DayStateKey, type LocalDate } from '@thekra/practice-core';
import { dayStateNameKey, EXCUSE_HADITH, EXCUSE_HADITH_IDS } from '@/lib/practice/hub-view';
import { useEvidence } from '@/lib/api/practice';
import { EvidenceList } from '@/components/practice/EvidenceList';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, CheckRow, Text, toast } from '@/ui';
import { TourTarget } from '@/components/tour/TourTarget';

/** Long enough to read the state's message (one or two sentences). */
const MESSAGE_MS = 6000;

const makeStyles = (t: Theme) => ({
  on: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.link },
  list: { gap: space.sm },
});

export function DayState({ today, date = today }: { today: LocalDate; date?: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const [isExcuseSaved, setIsExcuseSaved] = useState(false);
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  if (store.plans.length === 0) return null;
  const view = dayStateOn(store, date);
  const on = view.state !== 'normal';
  const label = on ? t(dayStateNameKey(view)) : t('habitsHub.dayState.button');

  function choose(state: DayStateKey) {
    setStore((s) => setDayState(s, date, state, today));
    if (DAY_STATE_INFO[state].excused) {
      setIsExcuseSaved(true);
      return;
    }
    setOpen(false);
    toast({ message: t(`habitsHub.dayState.messages.${state}`), duration: MESSAGE_MS });
  }

  function openList() {
    setIsExcuseSaved(false);
    setOpen(true);
  }

  return (
    <>
      <TourTarget step="dayState">
        <Button
          label={label}
          icon={on ? CircleCheck : CloudSun}
          variant="outline"
          style={on ? styles.on : undefined}
          size="sm"
          onPress={openList}
          // «حال يومي: مرض شديد» when a state is on; plain «حال يومي» otherwise, not «حال يومي: حال يومي» (round 9 ت-23).
          accessibilityLabel={on ? `${t('habitsHub.dayState.button')}: ${label}` : label}
        />
      </TourTarget>
      <BottomSheet visible={open} title={t('habitsHub.dayState.button')} onClose={() => setOpen(false)}>
        {isExcuseSaved ? (
          <>
            <Text variant="body">{t(`habitsHub.dayState.messages.${view.state}`)}</Text>
            <ExcuseMessage kind="general" />
            <Button label={t('habitsHub.ask.close')} variant="outline" onPress={() => setOpen(false)} block />
          </>
        ) : (
          <>
            <Text variant="small" tone="muted">
              {t('habitsHub.dayState.lead')}
            </Text>
            <View style={styles.list} accessibilityRole="radiogroup">
              {dayStatesFor(store.settings)
                .filter((state) => state !== 'shari')
                .map((state) => (
                  <CheckRow
                    key={state}
                    radio
                    title={t(`habitsHub.dayState.states.${state}`)}
                    hint={t(`habitsHub.dayState.hints.${state}`)}
                    checked={view.state === state && !(view.legacy && view.excused)}
                    onPress={() => choose(state)}
                  />
                ))}
            </View>
          </>
        )}
      </BottomSheet>
    </>
  );
}

/** The message of an excuse and its hadith, with its grade and source. Both hadiths are always requested together. */
export function ExcuseMessage({ kind }: { kind: keyof typeof EXCUSE_HADITH }) {
  const { t } = useTranslation();
  const evidence = useEvidence(EXCUSE_HADITH_IDS, useUiLocale());
  return (
    <>
      <Text variant="body">{t(kind === 'shari' ? 'habitsHub.dayState.shari.message' : 'habitsHub.dayState.excuseMessage')}</Text>
      <EvidenceList ids={[EXCUSE_HADITH[kind]]} byId={evidence.data} loading={evidence.isLoading} error={evidence.isError} title="" />
    </>
  );
}
