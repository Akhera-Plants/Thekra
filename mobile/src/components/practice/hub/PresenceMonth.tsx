/**
 * The one month calendar, in «سجلّي»: the days present in the last 30 and the kind band (practice-core
 * `monthSummary`), then the month grid with presence marks, occasion dots and the heavy days' cloud, and a small legend
 * drawn with the same marks. The Hijri months under the title follow «إظهار التاريخ الهجري».
 */

import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CloudSun } from 'lucide-react-native';
import type { LocalDate } from '@thekra/practice-core';
import type { PresenceMark } from '@/lib/practice/hub';
import { PRESENCE_WINDOW_DAYS } from '@/lib/practice/hub';
import type { MonthPresence } from '@/lib/practice/use-habits-hub';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Icon, Section, Text } from '@/ui';
import { MonthGrid } from './MonthGrid';
import { PresenceDot } from './PresenceDot';

const makeStyles = (t: Theme) => ({
  legend: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, columnGap: space.lg, rowGap: space.xs },
  legendItem: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  occasion: { width: 6, height: 6, borderRadius: radius.full, backgroundColor: t.colors.link },
});

export interface PresenceMonthProps {
  summary: MonthPresence;
  month: LocalDate;
  first: number;
  today: LocalDate;
  selected: LocalDate | null;
  showHijri: boolean;
  marks: ReadonlyMap<LocalDate, PresenceMark>;
  /** The heavy days («انشغالات طارئة»). */
  heavy: ReadonlySet<LocalDate>;
  occasions: ReadonlySet<LocalDate>;
  onSelect: (date: LocalDate) => void;
  onShiftMonth: (delta: number) => void;
}

export function PresenceMonth({ summary, month, first, today, selected, showHijri, marks, heavy, occasions, onSelect, onShiftMonth }: PresenceMonthProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <Section title={t('practice.hub.monthTitle')}>
      <Text variant="body">
        {/* Out of 30 days, or since the first habit when it is younger (round 9 ت-14). */}
        {t(summary.days < PRESENCE_WINDOW_DAYS ? 'practice.hub.presentDaysSince' : 'practice.hub.presentDays', { count: summary.presentDays })}
        {summary.band ? (
          <Text variant="body" weight="medium" tone="link">
            {` · ${t(`practice.band.${summary.band}`)}`}
          </Text>
        ) : null}
      </Text>
      <MonthGrid
        month={month}
        first={first}
        today={today}
        selected={selected}
        showHijri={showHijri}
        marks={marks}
        heavy={heavy}
        occasions={occasions}
        onSelect={onSelect}
        onShiftMonth={onShiftMonth}
      />
      <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={styles.legendItem}>
          <PresenceDot level="full" />
          <Text variant="caption" tone="muted">
            {t('practice.hub.legendFull')}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <PresenceDot level="partial" />
          <Text variant="caption" tone="muted">
            {t('practice.hub.legendPartial')}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.occasion} />
          <Text variant="caption" tone="muted">
            {t('practice.hub.occasionTag')}
          </Text>
        </View>
        {heavy.size > 0 ? (
          <View style={styles.legendItem}>
            <Icon icon={CloudSun} size={12} tone="muted" />
            <Text variant="caption" tone="muted">
              {t('habitsHub.dayState.states.busy')}
            </Text>
          </View>
        ) : null}
      </View>
    </Section>
  );
}
