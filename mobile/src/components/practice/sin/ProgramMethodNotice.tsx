/**
 * «منهجية الزلّات» on a «تخفّف» program (as on the website): a relapse asks to start a new count (with its reason), and a
 * milestone reached this week is said once. The verdicts are practice-core's `programRunStatus`.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react-native';
import {
  firstMilestone,
  lastMilestone,
  methodConfig,
  milestoneNews,
  PROGRAM_RELAPSE_REASONS,
  programRunStatus,
  restartProgramRun,
  type LocalDate,
  type RelapseReason,
  type SinProgram,
} from '@thekra/practice-core';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { space, useStyles } from '@/theme';
import { BottomSheet, Button, ButtonPair, Card, Chip, Text, toast, Wrap } from '@/ui';

const makeStyles = () => ({
  card: { gap: space.sm },
  group: { gap: space.sm },
  sheet: { gap: space.lg },
});

interface IProgramMethodNoticeProps {
  program: SinProgram;
  /** The sin's name, shown only inside the unlocked program. */
  title: string;
  today: LocalDate;
}

export function ProgramMethodNotice({ program, title, today }: IProgramMethodNoticeProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [isOpen, setIsOpen] = useState(false);
  const status = programRunStatus(program, today);
  const milestone = milestoneNews(status, today);
  if (!status || (!status.relapse && milestone === null)) return null;
  const config = methodConfig();
  const milestoneKey = milestone === lastMilestone(config) ? 'programLast' : milestone === firstMilestone(config) ? 'first' : 'programMiddle';
  return (
    <Card style={styles.card}>
      <Text>
        {status.relapse
          ? t(`habitsHub.method.relapse.${status.relapse.cause}`, { count: config.consecutiveSlips })
          : t(`habitsHub.method.milestone.${milestoneKey}`, { n: milestone })}
      </Text>
      {status.relapse ? (
        <>
          <Button label={t('habitsHub.method.relapse.open')} icon={RotateCcw} variant="outline" size="sm" onPress={() => setIsOpen(true)} />
          {isOpen ? <ProgramRelapseSheet program={program} title={title} today={today} onClose={() => setIsOpen(false)} /> : null}
        </>
      ) : null}
    </Card>
  );
}

function ProgramRelapseSheet({ program, title, today, onClose }: IProgramMethodNoticeProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const setStore = usePracticeStore((s) => s.setStore);
  const [reason, setReason] = useState<RelapseReason | null>(null);

  function handleStart() {
    setStore((s) => ({
      ...s,
      programs: s.programs.map((p) => (p.sinSlug === program.sinSlug && p.endedAt === undefined ? restartProgramRun(p, today, reason ?? undefined) : p)),
    }));
    onClose();
    toast(t('habitsHub.method.relapse.started'));
  }

  return (
    <BottomSheet
      visible
      title={t('habitsHub.method.relapse.title', { title })}
      onClose={onClose}
      footer={<ButtonPair size="lg" primary={{ label: t('habitsHub.method.relapse.start'), onPress: handleStart }} secondary={{ label: t('habitsHub.method.relapse.later'), onPress: onClose }} />}
    >
      <View style={styles.sheet}>
        <Text tone="muted">{t('habitsHub.method.relapse.lead')}</Text>
        <View style={styles.group}>
          <Text variant="heading" accessibilityRole="header">
            {t('habitsHub.method.relapse.reason')}
          </Text>
          <Wrap>
            {PROGRAM_RELAPSE_REASONS.map((r) => (
              <Chip key={r} label={t(`habitsHub.method.relapse.reasons.${r}`)} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </Wrap>
        </View>
      </View>
    </BottomSheet>
  );
}
