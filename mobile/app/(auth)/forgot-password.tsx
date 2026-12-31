/**
 * «نسيت كلمة المرور»: the address, then one answer whether it has an account or not. The link in the message opens the
 * website, where the new password is chosen; the member then signs in here with it.
 */

import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { CircleCheck } from 'lucide-react-native';
import { requestPasswordReset } from '@/lib/api/auth';
import { accountFailureKey, looksLikeEmail } from '@/lib/auth/account-security';
import { space, useStyles } from '@/theme';
import { Button, ErrorText, Field, Notice, PageHeader, Screen } from '@/ui';

const makeStyles = () => ({ form: { gap: space.lg } });

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSend() {
    setFailure(null);
    if (!looksLikeEmail(email)) {
      setEmailError(t('auth.emailInvalid'));
      return;
    }
    setIsSending(true);
    try {
      await requestPasswordReset(email.trim());
      setIsSent(true);
    } catch (error) {
      setFailure(t(accountFailureKey(error)));
    } finally {
      setIsSending(false);
    }
  }

  function handleChange(value: string) {
    setEmail(value);
    setEmailError(null);
    setFailure(null);
  }

  return (
    <Screen edges={['bottom']} keyboard>
      <PageHeader title={t('account.forgot.title')} lead={isSent ? undefined : t('account.forgot.lead')} />
      <View style={styles.form}>
        {isSent ? (
          <Notice icon={CircleCheck}>{t('account.forgot.sent')}</Notice>
        ) : (
          <>
            <Field
              label={t('auth.email')}
              value={email}
              onChangeText={handleChange}
              error={emailError}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={() => void handleSend()}
            />
            {failure ? <ErrorText>{failure}</ErrorText> : null}
            <Button label={t('account.forgot.submit')} onPress={() => void handleSend()} loading={isSending} block size="lg" />
          </>
        )}
        <Button label={t('account.forgot.backToLogin')} onPress={() => router.back()} variant="outline" block size="lg" />
      </View>
    </Screen>
  );
}
