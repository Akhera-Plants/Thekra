/** The two forms of «الأمان وكلمة المرور»; both ask for the current password. */

import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react-native';
import { requestEmailChange } from '@/lib/api/auth';
import { accountFailureKey, looksLikeEmail, PASSWORD_MIN } from '@/lib/auth/account-security';
import { queryKeys } from '@/lib/query-keys';
import { useAuthStore } from '@/lib/stores/auth-store';
import { space, useStyles } from '@/theme';
import { ButtonPair, ErrorText, Field, Notice, toast } from '@/ui';

const makeStyles = () => ({ form: { gap: space.lg } });

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isNew?: boolean;
  error?: string | null;
}

function PasswordField({ label, value, onChange, isNew = false, error }: PasswordFieldProps) {
  const { t } = useTranslation();
  return (
    <Field
      label={label}
      value={value}
      onChangeText={onChange}
      error={error}
      hint={isNew ? t('auth.passwordHint') : undefined}
      secureTextEntry
      reveal="password"
      textContentType={isNew ? 'newPassword' : 'password'}
      autoComplete={isNew ? 'new-password' : 'current-password'}
      autoCapitalize="none"
      autoCorrect={false}
    />
  );
}

export function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const changePassword = useAuthStore((s) => s.changePassword);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [nextError, setNextError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setFailure(null);
    if (next.length < PASSWORD_MIN) {
      setNextError(t('auth.passwordMin'));
      return;
    }
    setIsSaving(true);
    try {
      await changePassword(current, next);
    } catch (error) {
      setFailure(t(accountFailureKey(error)));
      setIsSaving(false);
      return;
    }
    void queryClient.invalidateQueries({ queryKey: queryKeys.accountSecurity(userId) });
    toast(t('account.password.changed'));
    onClose();
  }

  function handleNextChange(value: string) {
    setNext(value);
    setNextError(null);
  }

  return (
    <View style={styles.form}>
      <PasswordField label={t('account.security.currentPassword')} value={current} onChange={setCurrent} />
      <PasswordField label={t('account.newPassword')} value={next} onChange={handleNextChange} isNew error={nextError} />
      {failure ? <ErrorText>{failure}</ErrorText> : null}
      <ButtonPair
        primary={{ label: t('account.savePassword'), onPress: () => void handleSave(), loading: isSaving, disabled: !current || !next }}
        secondary={{ label: t('account.security.cancel'), onPress: onClose }}
      />
    </View>
  );
}

/** The new address takes effect only after the link sent to it is pressed; the current one is told at once. */
export function ChangeEmailForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      await requestEmailChange(password, email.trim());
      setIsSent(true);
    } catch (error) {
      setFailure(t(accountFailureKey(error)));
    } finally {
      setIsSending(false);
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    setEmailError(null);
  }

  if (isSent) return <Notice icon={CircleCheck}>{t('account.email.changeSent')}</Notice>;
  return (
    <View style={styles.form}>
      <Field
        label={t('account.email.newEmail')}
        value={email}
        onChangeText={handleEmailChange}
        error={emailError}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <PasswordField label={t('account.security.currentPassword')} value={password} onChange={setPassword} />
      {failure ? <ErrorText>{failure}</ErrorText> : null}
      <ButtonPair
        primary={{ label: t('account.email.changeSubmit'), onPress: () => void handleSend(), loading: isSending, disabled: !email || !password }}
        secondary={{ label: t('account.security.cancel'), onPress: onClose }}
      />
    </View>
  );
}
