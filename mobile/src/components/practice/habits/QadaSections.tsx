/**
 * The two qada sections of «فرائضي» (reports/القضاء ونماذج الإضافة.md):
 * - «قضاء الصلوات»: the existing prayer qada in place (practice-core qada.ts, synced): with a plan, the ring, today
 *   against the pace, the days left and the finish date, and today's − / + per prayer (with «تراجع»); «الخطة» opens
 *   its screen to edit or delete it. Without one, «ابدأ قضاء الصلوات» opposite the title opens the plan form here.
 * - «قضاء الصيام»: the days owed and the days made up (practice-core qada.ts, synced in the settings since owner round
 *   8, R7), «أنجزت n من m» and a neutral line with the days left before Ramadan. No streak and no «behind» words.
 */

import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react-native';
import {
  adoptDeviceFastingQada,
  daysUntilRamadan,
  FASTING_QADA_OWED_MAX,
  isFastingOwed,
  logFastingDays,
  setFastingQada,
  withFastingOwed,
  type FastingQada,
} from '@thekra/practice-core';
import { QadaPlanForm } from '@/components/practice/qada/QadaPlanForm';
import { QadaProgressView, QadaTodayLog } from '@/components/practice/qada/QadaProgress';
import { parseLogAmount } from '@/lib/practice/format';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles, type Theme } from '@/theme';
import { Button, ButtonPair, Card, ErrorText, Field, IconButton, SectionHeader, Text, TextLink, toast } from '@/ui';
import { QadaRing } from './QadaRing';

const makeStyles = (t: Theme) => ({
  section: { gap: space.md },
  compact: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  compactText: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, minHeight: 56, borderTopWidth: 1, borderTopColor: t.colors.border },
  name: { flex: 1, minWidth: 0 },
  count: { minWidth: 32, textAlign: 'center' as const, fontVariant: ['tabular-nums' as const] },
  numInput: { writingDirection: 'ltr' as const, textAlign: 'center' as const },
});

const openQada = () => router.push('/practice/qada');

export function PrayerQadaSection() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const plan = usePracticeStore((s) => s.store.settings.qada);
  const [starting, setStarting] = useState(false);
  return (
    <View style={styles.section}>
      <SectionHeader
        title={t('homeLayout.qada.prayersTitle')}
        lead={plan ? undefined : t('habitsHub.qada.entryHint')}
        action={
          plan ? (
            <TextLink label={t('homeLayout.qada.plan')} onPress={openQada} />
          ) : starting ? null : (
            <Button label={t('homeLayout.qada.begin')} icon={Plus} variant="outline" onPress={() => setStarting(true)} />
          )
        }
      />
      {plan ? (
        <>
          <QadaProgressView compact />
          <QadaTodayLog plan={plan} />
        </>
      ) : starting ? (
        <QadaPlanForm
          onDone={() => {
            setStarting(false);
            toast(t('habitsHub.qada.startedToast'));
          }}
          onCancel={() => setStarting(false)}
        />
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

export function FastingQadaSection() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const record = usePracticeStore((s) => s.store.settings.fastingQada ?? null);
  const setStore = usePracticeStore((s) => s.setStore);
  const hijriOffset = usePracticeStore((s) => s.store.settings.hijriOffset);
  const [editing, setEditing] = useState(false);
  const d = today();
  const untilRamadan = useMemo(() => daysUntilRamadan(d, hijriOffset), [d, hijriOffset]);
  const save = (next: FastingQada | null) => setStore((s) => setFastingQada(s, next));

  function change(add: 1 | -1) {
    if (!record) return;
    save(logFastingDays(record, add));
    toast({
      message: t(add > 0 ? 'homeLayout.fastingQada.loggedToast' : 'homeLayout.fastingQada.removedToast'),
      actionLabel: t('common.undo'),
      onAction: () => setStore((s) => (s.settings.fastingQada ? setFastingQada(s, logFastingDays(s.settings.fastingQada, -add)) : s)),
    });
  }

  function remove() {
    const kept = record;
    save(null);
    setEditing(false);
    toast({ message: t('homeLayout.fastingQada.removedAll'), actionLabel: t('common.undo'), onAction: () => save(kept) });
  }

  const header = (
    <>
    <SectionHeader
      title={t('homeLayout.fastingQada.title')}
      lead={record ? undefined : t('homeLayout.fastingQada.lead')}
      action={
        editing ? null : record ? (
          <TextLink label={t('homeLayout.fastingQada.edit')} onPress={() => setEditing(true)} />
        ) : (
          <Button label={t('homeLayout.fastingQada.begin')} icon={Plus} variant="outline" onPress={() => setEditing(true)} />
        )
      }
    />
    <DeviceFastingNotice />
    </>
  );

  if (!record && !editing) {
    return (
      <View style={styles.section}>
        {header}
      </View>
    );
  }
  if (!record || editing) {
    return (
      <View style={styles.section}>
        {header}
        <FastingOwedForm
          initial={record}
          onSave={(owed) => {
            save(withFastingOwed(record, owed, d));
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          onRemove={record ? remove : undefined}
        />
        </View>
    );
  }
  const remaining = record.owed - record.done;
  return (
    <View style={styles.section}>
      {header}
      <View style={styles.compact}>
        <QadaRing done={record.done} owed={record.owed} size={64} label={t('homeLayout.fastingQada.doneOf', { done: record.done, owed: record.owed })} />
        <View style={styles.compactText}>
          <Text variant="body" weight="medium">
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
      <View style={styles.row}>
        <Text variant="body" style={styles.name}>
          {t('homeLayout.fastingQada.days')}
        </Text>
        <IconButton icon={Minus} label={t('homeLayout.fastingQada.less')} onPress={() => change(-1)} disabled={record.done === 0} bordered />
        <Text variant="heading" style={styles.count}>
          {String(record.done)}
        </Text>
        <IconButton icon={Plus} label={t('homeLayout.fastingQada.more')} onPress={() => change(1)} disabled={remaining === 0} bordered />
      </View>
    </View>
  );
}

interface IFastingOwedFormProps {
  initial: FastingQada | null;
  onSave: (owed: number) => void;
  onCancel: () => void;
  onRemove?: () => void;
}

/** «كم يومًا عليك؟»: starts the record or changes its count (what was made up stays). */
function FastingOwedForm({ initial, onSave, onCancel, onRemove }: IFastingOwedFormProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [value, setValue] = useState(initial ? String(initial.owed) : '');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const owed = parseLogAmount(value) ?? 0;
    if (!isFastingOwed(owed)) return setError(t('homeLayout.fastingQada.owedError', { max: FASTING_QADA_OWED_MAX }));
    onSave(owed);
  }

  return (
    <View style={styles.section}>
      <Field
        label={t('homeLayout.fastingQada.owedLabel')}
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setError(null);
        }}
        keyboardType="number-pad"
        maxLength={4}
        autoFocus
        style={styles.numInput}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ButtonPair
        primary={{ label: t(initial ? 'habitsHub.qada.save' : 'homeLayout.fastingQada.start'), onPress: submit }}
        secondary={{ label: t('common.cancel'), onPress: onCancel }}
      />
      {onRemove ? <TextLink label={t('homeLayout.fastingQada.remove')} onPress={onRemove} muted /> : null}
    </View>
  );
}
