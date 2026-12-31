/**
 * «السماح بتصوير شاشات تخفَّف» (owner round 10): its switch, the same one in «الإعدادات › الخصوصية» and in the privacy
 * sheet of «تخفَّف», and the quiet line on the screens it closes. Android does not tell the app of a blocked screenshot,
 * so the line is always there while capture is blocked, not after an attempt.
 */

import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { usePracticeStore } from '@/lib/practice/practice-store';
import { CAN_SHIELD } from '@/lib/practice/use-sin-screen-shield';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles } from '@/theme';
import { Button, SwitchRow, Text, toast } from '@/ui';

const makeStyles = () => ({
  note: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md },
  text: { flex: 1, minWidth: 0 },
});

export function SinCaptureSwitch() {
  const { t } = useTranslation();
  const isAllowed = usePracticeStore((s) => s.prefs.sinScreenCapture);
  const setPrefs = usePracticeStore((s) => s.setPrefs);
  if (!CAN_SHIELD) return null;
  return (
    <SwitchRow
      label={t('sinCapture.label')}
      hint={t('sinCapture.hint')}
      value={isAllowed}
      onValueChange={(on) => {
        setPrefs((p) => ({ ...p, sinScreenCapture: on }));
        toast(on ? t('sinCapture.allowed') : t('sinCapture.blocked'));
      }}
    />
  );
}

/** `onLeave` closes the sheet the line sits in before the settings open. */
export function SinCaptureNote({ onLeave }: { onLeave?: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const isAllowed = usePracticeStore((s) => s.prefs.sinScreenCapture);
  const isMember = useAuthStore((s) => s.user !== null);
  if (!CAN_SHIELD || isAllowed || !isMember) return null;
  return (
    <View style={styles.note}>
      <Text variant="small" tone="muted" style={styles.text}>
        {t('sinCapture.note')}
      </Text>
      <Button
        label={t('sinCapture.open')}
        variant="outline"
        size="sm"
        onPress={() => {
          onLeave?.();
          router.push('/settings/privacy');
        }}
      />
    </View>
  );
}
