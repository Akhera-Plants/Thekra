/**
 * The two qada sections of «فرائضي» (reports/القضاء ونماذج الإضافة.md):
 * - «قضاء الصلوات»: the prayer qada in place (practice-core qada.ts, synced): with a plan, the ring, today against the
 *   pace, the days left and the finish date, and one counter per prayer (owner round 8). «سجّل صلاة قضيتها» and «عدّل»
 *   side by side under the title; «ابدأ» / «عدّل» open one sheet: what is left of each prayer, the pace, «احفظ», deleting.
 * - «قضاء الصيام»: the days owed and the days made up (practice-core qada.ts, synced in the settings since owner round
 *   8, R7), «أنجزت n من m» and a neutral line with the days left before Ramadan. No streak and no «behind» words.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Pencil, Plus } from 'lucide-react-native';
import {
  adoptDeviceFastingQada,
  daysUntilRamadan,
  FASTING_QADA_OWED_MAX,
  isFastingOwed,
  logFastingDays,
  setFastingQada,
  setQadaPlan,
  type FastingQada,
} from '@thekra/practice-core';
import { QadaPlanForm } from '@/components/practice/qada/QadaPlanForm';
import { QadaLogButton, QadaProgressView, QadaTodayLog } from '@/components/practice/qada/QadaProgress';
import { parseLogAmount, toWesternDigits } from '@/lib/practice/format';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Button, ButtonPair, Card, ErrorText, Field, SectionHeader, Text, toast } from '@/ui';
import { QadaRing } from './QadaRing';

const makeStyles = (t: Theme) => ({
  section: { gap: space.md },
  actions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.sm },
  compact: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  compactText: { flex: 1, minWidth: 0, gap: 2 },
  numInput: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

/**
 * «قضاء الصلوات» in «فرائضي» (owner round 8): the ring, then one counter per prayer; starting, editing and deleting open
 * one sheet with a clear «احفظ», as «قضاء الصيام».
 */
export function PrayerQadaSection() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const plan = usePracticeStore((s) => s.store.settings.qada);
  const setStore = usePracticeStore((s) => s.setStore);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const openSheet = () => setIsSheetOpen(true);
  const closeSheet = () => setIsSheetOpen(false);

  function remove() {
    const kept = plan ?? null;
    setStore((s) => setQadaPlan(s, null));
    closeSheet();
    toast({ message: t('habitsHub.qada.removedToast'), actionLabel: t('common.undo'), onAction: () => setStore((s) => setQadaPlan(s, kept)) });
  }

  return (
    <View style={styles.section}>
      <SectionHeader
        title={t('homeLayout.qada.prayersTitle')}
        lead={plan ? undefined : t('habitsHub.qada.entryHint')}
        action={plan ? undefined : <Button label={t('homeLayout.qada.begin')} icon={Plus} variant="outline" size="sm" onPress={openSheet} />}
      />
      {plan ? (
        <>
          <View style={styles.actions}>
            <QadaLogButton />
            <Button label={t('homeLayout.qada.edit')} icon={Pencil} variant="outline" size="sm" onPress={openSheet} />
          </View>
          <QadaProgressView compact />
          <QadaTodayLog plan={plan} />
        </>
      ) : null}
      {isSheetOpen ? (
        <BottomSheet visible title={t(plan ? 'habitsHub.qada.edit' : 'homeLayout.qada.begin')} onClose={closeSheet}>
          <View style={styles.section}>
            <QadaPlanForm
              initial={plan}
              onDone={() => {
                closeSheet();
                toast(t(plan ? 'habitsHub.qada.savedToast' : 'habitsHub.qada.startedToast'));
              }}
              onCancel={closeSheet}
            />
            {plan ? <Button label={t('habitsHub.qada.remove')} variant="destructive" size="sm" onPress={remove} /> : null}
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
}

/**
 * An older build's «قضاء الصيام», kept on this device only (prefs `deviceFastingQada`), shown once to a signed-in member
 * (owner round 8, R7): «احفظه في بياناتي» puts it in the synced settings (in place of the account's own record, which
 * the card then says first), «احذفه» drops it; either way it never shows again, and a sign-out drops it too. Nothing goes up without that choice, since that build's sign-out left it for whoever used the device next.
 */
function DeviceFastingNotice() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const device = usePracticeStore((s) => s.prefs.deviceFastingQada);
  const hasAccountRecord = usePracticeStore((s) => s.store.settings.fastingQada !== undefined);
  const setStore = usePracticeStore((s) => s.setStore);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  const isSignedIn = useAuthStore((s) => s.user !== null);
  if (!device || !isSignedIn) return null;
  const forget = () => setPrefs((p) => ({ ...p, deviceFastingQada: null }));
  const handleSave = () => {
    setStore((s) => (s.settings.fastingQada ? setFastingQada(s, device) : adoptDeviceFastingQada(s, device)));
    forget();
  };
  return (
    <Card style={styles.section}>
      <Text>{t('homeLayout.fastingQada.deviceFound', { done: device.done, owed: device.owed })}</Text>
      {hasAccountRecord ? <Text tone="muted">{t('homeLayout.fastingQada.deviceReplaces')}</Text> : null}
      <ButtonPair
        primary={{ label: t('homeLayout.fastingQada.deviceSave'), variant: 'outline', onPress: handleSave }}
        secondary={{ label: t('homeLayout.fastingQada.deviceDelete'), variant: 'ghost', onPress: forget }}
      />
    </Card>
  );
}

/**
 * «قضاء الصيام» (flow redone after round 8, as on the site): the ring, «أنجزت n من m» and what is left; the one
 * frequent act is one tap, «سجّل يومًا قضيته» (+1, with «تراجع»); starting, changing both counts and deleting open one
 * sheet with a clear «احفظ».
 */
export function FastingQadaSection() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const record = usePracticeStore((s) => s.store.settings.fastingQada ?? null);
  const setStore = usePracticeStore((s) => s.setStore);
  const hijriOffset = usePracticeStore((s) => s.store.settings.hijriOffset);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const d = today();
  const untilRamadan = useMemo(() => daysUntilRamadan(d, hijriOffset), [d, hijriOffset]);
  const save = (next: FastingQada | null) => setStore((s) => setFastingQada(s, next));
  const change = (add: number) => setStore((s) => (s.settings.fastingQada ? setFastingQada(s, logFastingDays(s.settings.fastingQada, add)) : s));
  const openSheet = () => setIsSheetOpen(true);
  const closeSheet = () => setIsSheetOpen(false);

  function logDay() {
    change(1);
    toast({ message: t('homeLayout.fastingQada.loggedToast'), actionLabel: t('common.undo'), onAction: () => change(-1) });
  }

  function remove() {
    const kept = record;
    save(null);
    closeSheet();
    toast({ message: t('homeLayout.fastingQada.removedAll'), actionLabel: t('common.undo'), onAction: () => save(kept) });
  }

  const remaining = record ? record.owed - record.done : 0;
  return (
    <View style={styles.section}>
      <SectionHeader
        title={t('homeLayout.fastingQada.title')}
        lead={record ? undefined : t('homeLayout.fastingQada.lead')}
        action={record ? undefined : <Button label={t('homeLayout.fastingQada.begin')} icon={Plus} variant="outline" size="sm" onPress={openSheet} />}
      />
      {record ? (
        <View style={styles.actions}>
          {remaining > 0 ? <Button label={t('homeLayout.fastingQada.logDay')} icon={CalendarCheck} variant="outline" size="sm" onPress={logDay} /> : null}
          <Button label={t('homeLayout.fastingQada.edit')} icon={Pencil} variant="outline" size="sm" onPress={openSheet} />
        </View>
      ) : null}
      <DeviceFastingNotice />
      {record ? (
        <>
          <View style={styles.compact}>
            <QadaRing done={record.done} owed={record.owed} size={64} label={t('homeLayout.fastingQada.doneOf', { done: record.done, owed: record.owed })} />
            <View style={styles.compactText}>
              <Text variant="body" weight="medium" accessibilityLiveRegion="polite">
                {t('homeLayout.fastingQada.doneOf', { done: record.done, owed: record.owed })}
              </Text>
              <Text variant="small" tone="muted">
                {remaining === 0
                  ? t('habitsHub.qada.finished')
                  : untilRamadan !== null
                    ? t('homeLayout.fastingQada.untilRamadan', { count: untilRamadan })
                    : t('homeLayout.fastingQada.left', { count: remaining })}
              </Text>
            </View>
          </View>
        </>
      ) : null}
      {isSheetOpen ? (
        <FastingQadaSheet
          record={record}
          onSave={(values) => {
            save({ ...values, startedOn: record?.startedOn ?? d });
            closeSheet();
          }}
          onClose={closeSheet}
          onRemove={record ? remove : undefined}
        />
      ) : null}
    </View>
  );
}

interface IFastingQadaSheetProps {
  record: FastingQada | null;
  onSave: (values: { owed: number; done: number }) => void;
  onClose: () => void;
  onRemove?: () => void;
}

/** Starts the record or changes both counts; «احفظ» is the only way a change lands (an empty «قضيت» is 0). */
function FastingQadaSheet({ record, onSave, onClose, onRemove }: IFastingQadaSheetProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [owed, setOwed] = useState(record ? String(record.owed) : '');
  const [done, setDone] = useState(record ? String(record.done) : '');
  const [owedError, setOwedError] = useState<string | null>(null);
  const [doneError, setDoneError] = useState<string | null>(null);

  function submit() {
    const owedN = parseLogAmount(owed) ?? 0;
    if (!isFastingOwed(owedN)) return setOwedError(t('homeLayout.fastingQada.owedError', { max: FASTING_QADA_OWED_MAX }));
    const doneText = toWesternDigits(done).trim();
    const doneN = /^0*$/.test(doneText) ? 0 : parseLogAmount(doneText);
    if (doneN === null || doneN > owedN) return setDoneError(t('homeLayout.fastingQada.doneError', { max: owedN }));
    onSave({ owed: owedN, done: doneN });
  }

  return (
    <BottomSheet
      visible
      title={t(record ? 'homeLayout.fastingQada.editTitle' : 'homeLayout.fastingQada.begin')}
      onClose={onClose}
      footer={
        <ButtonPair
          primary={{ label: t('habitsHub.qada.save'), onPress: submit }}
          secondary={{ label: t('common.cancel'), onPress: onClose }}
        />
      }
    >
      <View style={styles.section}>
        <Text tone="muted">{t('homeLayout.fastingQada.dialogLead')}</Text>
        <Field
          label={t('homeLayout.fastingQada.owedLabel')}
          value={owed}
          onChangeText={(v) => {
            setOwed(v);
            setOwedError(null);
          }}
          keyboardType="number-pad"
          maxLength={4}
          autoFocus
          style={styles.numInput}
        />
        {owedError ? <ErrorText>{owedError}</ErrorText> : null}
        <Field
          label={t('homeLayout.fastingQada.doneLabel')}
          value={done}
          onChangeText={(v) => {
            setDone(v);
            setDoneError(null);
          }}
          keyboardType="number-pad"
          maxLength={4}
          style={styles.numInput}
        />
        {doneError ? <ErrorText>{doneError}</ErrorText> : null}
        {onRemove ? <Button label={t('homeLayout.fastingQada.remove')} variant="destructive" size="sm" onPress={onRemove} /> : null}
      </View>
    </BottomSheet>
  );
}
