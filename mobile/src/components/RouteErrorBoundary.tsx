/**
 * Shown instead of a blank screen when a screen throws while rendering (round-5 QA, owner 2026-12-21: the app must
 * never fall down whole): the kit's error state with «حاول مجددًا», which re-renders the route, and «العودة إلى
 * الرئيسية». The error goes to the log (logcat `ReactNativeJS` in a release build) so its cause can be found.
 *
 * `RouteErrorBoundary`: exported as `ErrorBoundary` from the layouts and the root-stack screens, inside the theme and
 * i18n providers of the root layout. `RootErrorBoundary`: the root layout's own, outside those providers (they may be
 * what failed), so it draws with plain views and the palette alone.
 */
import React, { useEffect } from 'react';
import { Pressable, Text, View, useColorScheme } from 'react-native';
import { router, type ErrorBoundaryProps } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { describeError } from '@/lib/global-error-handler';
import i18n from '@/lib/i18n';
import { dark, light } from '@/theme';
import { uiFont } from '@/theme/fonts';
import { ErrorState, Screen } from '@/ui';

function goHome(retry: ErrorBoundaryProps['retry']) {
  try {
    router.replace('/');
  } catch {
    // no navigator to go through: showing the screen again is all that is left
  }
  void retry();
}

function useLogError(error: Error) {
  useEffect(() => {
    console.error('[ErrorBoundary]', describeError(error));
  }, [error]);
}

export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useLogError(error);
  return (
    <Screen>
      <ErrorState
        message={t('errors.screen')}
        onRetry={() => void retry()}
        secondaryAction={{ label: t('common.backHome'), onPress: () => goHome(retry) }}
      />
    </Screen>
  );
}

export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const c = useColorScheme() === 'dark' ? dark : light;
  useLogError(error);
  const say = (key: string, arabic: string) => (i18n.isInitialized ? i18n.t(key) : arabic);
  const english = i18n.language === 'en';
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: c.background }}>
      <Text style={{ color: c.foreground, fontFamily: uiFont('semibold', english), fontSize: 20, textAlign: 'center' }}>
        {say('errors.title', 'تعذّر تحميل هذا الآن')}
      </Text>
      <Text style={{ color: c.mutedForeground, fontFamily: uiFont('regular', english), fontSize: 15, lineHeight: 24, textAlign: 'center' }}>
        {say('errors.screen', 'حدث خطأ في هذه الشاشة. حاول مجددًا، أو عُد إلى الرئيسية.')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={{ minHeight: 48, minWidth: 160, paddingHorizontal: 24, borderRadius: 12, justifyContent: 'center', backgroundColor: c.primary }}
      >
        <Text style={{ color: c.primaryForeground, fontFamily: uiFont('medium', english), fontSize: 16, textAlign: 'center' }}>{say('common.retry', 'حاول مجددًا')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => goHome(retry)}
        style={{ minHeight: 48, minWidth: 160, paddingHorizontal: 24, borderRadius: 12, justifyContent: 'center', borderWidth: 1, borderColor: c.controlBorder }}
      >
        <Text style={{ color: c.foreground, fontFamily: uiFont('medium', english), fontSize: 16, textAlign: 'center' }}>{say('common.backHome', 'العودة إلى الرئيسية')}</Text>
      </Pressable>
    </View>
  );
}
