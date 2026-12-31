import React from 'react';
import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react-native';
import { HELPLINE_DIRECTORY_URL } from '@thekra/practice-core';
import { Button, Card, Text } from '@/ui';

function openHelplines() {
  void Linking.openURL(HELPLINE_DIRECTORY_URL).catch(() => undefined);
}

/**
 * The quiet pointer to help on a help-only sin (practice-core `isHelpOnlySin`, owner 2026-12-22), as on the website: on
 * the sin page in place of «تخفّف», and in place of the stages of a program started before. Two interface lines and a
 * link to a directory of helplines by country; no phone number, verse, hadith or ruling.
 */
export function SinHelpNote() {
  const { t } = useTranslation();
  return (
    <Card accessibilityLabel={t('sinProgram.atRisk.label')}>
      <Text variant="heading">{t('sinProgram.atRisk.alone')}</Text>
      <Text variant="body" tone="muted">
        {t('sinProgram.atRisk.talk')}
      </Text>
      <Button
        label={t('sinProgram.atRisk.link')}
        icon={ExternalLink}
        variant="outline"
        size="sm"
        accessibilityHint={t('sinProgram.atRisk.newTab')}
        onPress={openHelplines}
      />
    </Card>
  );
}
