/**
 * «حسابي › حين تسجّل عملًا (تجربة)» (owner 2026-12-19): the six ideas for what answers a tick, tried on examples at the
 * top, and one switch each for what shows on «اليوم» (log-moment-store; on this device only).
 */

import React from 'react';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LOG_MOMENT_IDEAS, useLogMomentStore } from '@/lib/stores/log-moment-store';
import { LogMomentPreview } from '@/components/practice/log-moment/LogMomentPreview';
import { PageHeader, Screen, SectionDivider, SectionHeader, SwitchRow, Text } from '@/ui';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function LogMomentScreen() {
  const { t } = useTranslation();
  const ideas = useLogMomentStore((s) => s.ideas);
  const setIdea = useLogMomentStore((s) => s.setIdea);
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('logMoment.title') }} />
      <PageHeader title={t('logMoment.title')} />
      <Text variant="body" tone="muted">
        {t('logMoment.intro')}
      </Text>
      <SectionHeader title={t('logMoment.previewTitle')} size="heading" />
      <LogMomentPreview />
      <SectionDivider />
      <SectionHeader title={t('logMoment.ideasTitle')} size="heading" />
      {LOG_MOMENT_IDEAS.map((idea) => (
        <SwitchRow
          key={idea}
          label={t(`logMoment.ideas.${idea}.label`)}
          hint={t(`logMoment.ideas.${idea}.hint`)}
          value={ideas[idea]}
          onValueChange={(on) => setIdea(idea, on)}
        />
      ))}
    </Screen>
  );
}
