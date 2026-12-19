/**
 * The tour's invitation, once, at the top of «الرئيسية» (practice-core `tour.ts`): a calm card, nothing dimmed, «ابدأ
 * الجولة» or «لا، شكرًا». Either answer marks it seen on this device; «حسابي» replays it. «شاهد الشرح» shows only once
 * the owner sets `TOUR_VIDEO_URL`.
 */

import React, { useCallback, useEffect } from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TOUR_VIDEO_URL } from '@thekra/practice-core';
import { useTourStore } from '@/lib/tour/tour-store';
import { space } from '@/theme';
import { ButtonPair, Card, Text, TextLink } from '@/ui';

export function TourInvite() {
  const { t } = useTranslation();
  const isSeen = useTourStore((s) => s.isSeen);
  const start = useTourStore((s) => s.start);
  const end = useTourStore((s) => s.end);
  const hydrate = useTourStore((s) => s.hydrate);
  useEffect(() => {
    if (isSeen === null) void hydrate();
  }, [isSeen, hydrate]);
  const handleVideo = useCallback(() => {
    if (TOUR_VIDEO_URL) void Linking.openURL(TOUR_VIDEO_URL).catch(() => undefined);
  }, []);
  if (isSeen !== false) return null;

  return (
    <Card style={{ gap: space.sm }}>
      <Text variant="heading" accessibilityRole="header">
        {t('tour.invite.title')}
      </Text>
      <Text variant="body">{t('tour.invite.body')}</Text>
      <Text variant="small" tone="muted">
        {t('tour.invite.later')}
      </Text>
      {TOUR_VIDEO_URL ? <TextLink label={t('tour.invite.video')} onPress={handleVideo} /> : null}
      <ButtonPair primary={{ label: t('tour.invite.start'), onPress: start }} secondary={{ label: t('tour.invite.dismiss'), onPress: end }} style={{ marginTop: space.xs }} />
    </Card>
  );
}
