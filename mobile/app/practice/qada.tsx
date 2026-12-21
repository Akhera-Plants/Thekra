/**
 * «قضاء الصلوات» (owner round 6, C-01a; owner 2026-12-11; practice-core qada.ts), reached from «الكل › الفرائض» and
 * «فرائضي»: a member who owes
 * prayers enters what is left of each prayer (owner round 8: one counter per prayer) and a pace (prayers a day), then
 * logs what he makes up. A
 * circular chart (react-native-svg) shows how much is done. Kind words only: no «فاتتك», no failure counts; the pace is
 * his own and «on your way» is said without pressure. Synced with the account (settings.qada + qadaLogs).
 * - No plan: the set-up (total or per prayer, the pace chips or a typed pace) and «ابدأ».
 * - A plan: the ring and «أنجزت n من m», today against the pace, the days left at this pace; one counter per
 *   prayer, and «سجّل صلاة قضيتها» (it asks which prayer; an older total not yet split is one choice); «تعديل الخطة» in a sheet; «احذف الخطة» in «⋯», confirmed (the
 *   logs stay).
 * Each make-up offers «تراجع», the plan form has an approximate estimate from a span, and the pace is held at what is left
 * (components/practice/qada).
 */

import React, { useState } from 'react';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PencilLine, Trash2 } from 'lucide-react-native';
import { qadaProgress, setQadaPlan } from '@thekra/practice-core';
import { QadaPlanForm } from '@/components/practice/qada/QadaPlanForm';
import { QadaLogButton, QadaProgressView, QadaTodayLog } from '@/components/practice/qada/QadaProgress';
import { today, usePracticeStore } from '@/lib/practice/practice-store';
import { ActionMenu, BottomSheet, Loading, PageHeader, Screen, SectionDivider, toast } from '@/ui';

export default function QadaScreen() {
  const { t } = useTranslation();
  const hydrated = usePracticeStore((s) => s.hydrated);
  const store = usePracticeStore((s) => s.store);
  const setStore = usePracticeStore((s) => s.setStore);
  const [editing, setEditing] = useState(false);
  if (!hydrated) return <Loading />;
  const title = t('homeLayout.qada.prayersTitle');
  const d = today();
  const progress = qadaProgress(store, d);
  const plan = store.settings.qada;
  return (
    <Screen edges={['bottom']} keyboard>
      <Stack.Screen
        options={{
          title,
          headerRight: plan
            ? () => (
                <ActionMenu
                  items={[
                    { label: t('habitsHub.qada.edit'), icon: PencilLine, onPress: () => setEditing(true) },
                    {
                      label: t('habitsHub.qada.remove'),
                      icon: Trash2,
                      destructive: true,
                      onPress: () => {
                        setStore((s) => setQadaPlan(s, null));
                        toast(t('habitsHub.qada.removedToast'));
                      },
                      confirm: { title: t('habitsHub.qada.remove'), message: t('habitsHub.qada.removeBody'), confirmLabel: t('common.delete') },
                    },
                  ]}
                />
              )
            : undefined,
        }}
      />
      <PageHeader title={title} lead={t('habitsHub.qada.lead')} />
      {!plan || !progress ? (
        <QadaPlanForm onDone={() => toast(t('habitsHub.qada.startedToast'))} onCancel={() => router.back()} />
      ) : (
        <>
          <QadaProgressView />
          <QadaLogButton />
          <SectionDivider />
          <QadaTodayLog plan={plan} title={t('habitsHub.qada.todayTitle')} lead={t('habitsHub.qada.todayLead')} />
          {editing ? (
            <BottomSheet visible title={t('habitsHub.qada.edit')} onClose={() => setEditing(false)}>
              <QadaPlanForm
                initial={plan}
                onDone={() => {
                  setEditing(false);
                  toast(t('habitsHub.qada.savedToast'));
                }}
                onCancel={() => setEditing(false)}
              />
            </BottomSheet>
          ) : null}
        </>
      )}
    </Screen>
  );
}
