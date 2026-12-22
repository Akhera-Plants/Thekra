/**
 * «فرائضي» only (owner round 10):
 * - `GenderQuestion`: asked once, while the setting is empty; «لاحقًا» puts it off on this
 *   device, and «اللغة والمظهر» in the settings still has it.
 * - `ShariExcuse`: a woman's «عندي مانع شرعي» for today while she tracks her prayers, or, on such a day, its message with its hadith in place of the
 *   prayers. The reason stays on the device (practice-core `withoutPrivateReasons`): the server gets an excused day.
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dayStateOn, dayStatesFor, GENDERS, fardEnabled, setDayState, updateSettings, type LocalDate } from '@thekra/practice-core';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { space, useStyles } from '@/theme';
import { Button, Card, Text, Wrap } from '@/ui';
import { ExcuseMessage } from '@/components/practice/hub/DayState';

const makeStyles = () => ({
  message: { gap: space.md },
});

export function GenderQuestion() {
  const { t } = useTranslation();
  const isAsked = usePracticeStore((s) => s.store.settings.gender === undefined && !s.prefs.genderPostponed);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  if (!isAsked) return null;
  return (
    <Card>
      <Text variant="body">{t('settings.gender.question')}</Text>
      <Wrap>
        {GENDERS.map((gender) => (
          <Button key={gender} label={t(`settings.gender.${gender}`)} variant="outline" onPress={() => setStore((s) => updateSettings(s, { gender }))} />
        ))}
        <Button label={t('settings.gender.later')} variant="outline" onPress={() => setPrefs((p) => ({ ...p, genderPostponed: true }))} />
      </Wrap>
    </Card>
  );
}

export function ShariExcuse({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isExcused = usePracticeStore((s) => dayStateOn(s.store, today).state === 'shari');
  const isOffered = usePracticeStore((s) => fardEnabled(s.store) && dayStatesFor(s.store.settings).includes('shari'));
  const setStore = usePracticeStore((s) => s.setStore);
  if (isExcused) {
    return (
      <View style={styles.message}>
        <ExcuseMessage kind="shari" />
        <Text variant="small" tone="muted">
          {t('habitsHub.dayState.shari.privacy')}
        </Text>
        <Wrap>
          <Button label={t('practice.plan.undo')} variant="outline" onPress={() => setStore((s) => setDayState(s, today, 'normal', today))} />
        </Wrap>
      </View>
    );
  }
  if (!isOffered) return null;
  return (
    <Wrap>
      <Button label={t('habitsHub.dayState.shari.action')} variant="outline" onPress={() => setStore((s) => setDayState(s, today, 'shari', today))} />
    </Wrap>
  );
}
