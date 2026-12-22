import React from 'react';
import { View } from 'react-native';
import { pick, type QuotedRuling } from '@/lib/practice/catalog-types';
import { useUiLocale } from '@/lib/practice/use-practice-lifecycle';
import { space, useStyles, type Theme } from '@/theme';
import { Text } from '@/ui';

const makeStyles = (t: Theme) => ({
  block: { gap: space.md },
  quote: { gap: space.sm, borderStartWidth: 2, borderStartColor: t.colors.primary, paddingStart: space.lg },
});

/**
 * How repentance from a sin in people's rights is made (owner, round 8: S2, as on the website): our one intro line, then
 * an-Nawawi's words quoted as they are in «رياض الصالحين» (باب التوبة) with the source under them.
 */
export function PeopleRightsRuling({ ruling }: { ruling: QuotedRuling }) {
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  return (
    <View style={styles.block}>
      <Text variant="heading" accessibilityRole="header">
        {pick(ruling, 'title', locale)}
      </Text>
      <Text variant="body">
        {pick(ruling, 'intro', locale)}
      </Text>
      <RulingQuote ruling={ruling} />
    </View>
  );
}

/** The quoted words alone, with their source. */
export function RulingQuote({ ruling }: { ruling: Pick<QuotedRuling, 'textAr' | 'textEn' | 'sourceAr' | 'sourceEn'> }) {
  const styles = useStyles(makeStyles);
  const locale = useUiLocale();
  return (
    <View style={styles.quote}>
      <Text variant={locale === 'ar' ? 'reading' : 'body'}>{pick(ruling, 'text', locale)}</Text>
      <Text variant="small" tone="muted">
        {pick(ruling, 'source', locale)}
      </Text>
    </View>
  );
}
