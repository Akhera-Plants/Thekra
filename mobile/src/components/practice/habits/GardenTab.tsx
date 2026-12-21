/**
 * «سجلّي › بستاني» (owner 2026-12-19): a line of hope over the garden (a prayer, not a promise of reward, and quoted
 * from no text), then the month between its arrows (no next month after the current one), then its beds
 * (`RecordGarden`).
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { LocalDate } from '@thekra/practice-core';
import { addMonths, monthEnd, monthStart, monthTitle } from '@/lib/practice/calendar-grid';
import { useDateNames } from '@/lib/practice/use-habits-hub';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles } from '@/theme';
import { IconButton, Text } from '@/ui';
import { RecordGarden } from './RecordGarden';

const makeStyles = () => ({
  root: { gap: space.xl },
  nav: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm },
  navSpacer: { width: 48, height: 48 },
  grow: { flex: 1, minWidth: 0 },
});

export function GardenTab({ today }: { today: LocalDate }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  const names = useDateNames();
  const current = monthStart(today);
  const [month, setMonth] = useState(current);
  const isCurrent = month >= current;
  return (
    <View style={styles.root}>
      <Text variant="body" tone="link">
        {t('habitsHub.record.garden.hope')}
      </Text>
      <View style={styles.nav}>
        <IconButton icon={locale === 'ar' ? ChevronRight : ChevronLeft} label={t('practice.hub.previousMonth')} onPress={() => setMonth((m) => addMonths(m, -1))} />
        <View style={styles.grow}>
          <Text variant="heading" align="center">
            {monthTitle(month, names)}
          </Text>
          <Text variant="small" tone="muted" align="center">
            {t('habitsHub.record.garden.monthLead')}
          </Text>
        </View>
        {isCurrent ? (
          <View style={styles.navSpacer} />
        ) : (
          <IconButton icon={locale === 'ar' ? ChevronLeft : ChevronRight} label={t('practice.hub.nextMonth')} onPress={() => setMonth((m) => addMonths(m, 1))} />
        )}
      </View>
      {/* Keyed by month: a flower picked in one month must not stay open, with its date, in another. */}
      <RecordGarden key={month} from={month} to={monthEnd(month)} today={today} current={isCurrent} empty={t('habitsHub.record.garden.monthEmpty')} />
    </View>
  );
}
