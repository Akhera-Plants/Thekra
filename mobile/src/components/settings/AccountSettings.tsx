/**
 * Settings ← «الحساب»: who is signed in and the practice sync (or the guest note with the way in), «الأمان وكلمة المرور», then signing out
 * (a plain row), and at the bottom, apart under its own «منطقة الحذف» header, «حذف الحساب» as a bordered destructive
 * button (password → DELETE /v1/auth/me → local sign-out, which removes the practice data from this device; store
 * policy requires it in the app). Signing out pushes what is unsynced first and warns once about what would be lost.
 */

import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, KeyRound, LogOut, RefreshCw, Trash2 } from 'lucide-react-native';
import { useAuthStore } from '@/lib/stores/auth-store';
import { deleteAccount } from '@/lib/api/practice';
import { signOutWouldLose } from '@/lib/practice/sign-out';
import { syncPractice, useSyncStatus } from '@/lib/practice/sync-runner';
import { nowTime } from '@/lib/practice/format';
import { queryKeys } from '@/lib/query-keys';
import { ApiError } from '@/lib/types/api';
import { radius, space, useStyles, type Theme } from '@/theme';
import { Button, Field, ListRow, Notice, Text, SectionDivider, ButtonPair, ProfileMark, confirm } from '@/ui';
import { SettingsGroup } from './SettingsSections';

const makeStyles = (t: Theme) => ({
  guest: { gap: space.md, paddingVertical: space.lg },
  sync: { gap: space.sm, paddingVertical: space.md },
  danger: { gap: space.md, marginTop: space['2xl'] },
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'center' as const, padding: space.xl },
  dialog: {
    backgroundColor: t.colors.card,
    borderColor: t.colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.xl,
    gap: space.md,
  },
  dialogActions: { gap: space.sm, marginTop: space.xs },
});

export function AccountSettings() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const clearSession = useAuthStore((s) => s.clearSession);
  const qc = useQueryClient();
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  /** The account's cached copies: what it saved, and the topics of what it read. */
  function forgetAccountQueries() {
    qc.removeQueries({ queryKey: queryKeys.favorites.all });
    qc.removeQueries({ queryKey: queryKeys.quotes.allTopics });
  }

  async function handleDeleteAccount() {
    if (!password) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
      // Signed out locally: the account's cached copies and this device's practice data go with it.
      await clearSession();
      forgetAccountQueries();
      setDeleteOpen(false);
      setPassword('');
      setAccountDeleted(true);
    } catch (e) {
      const wrong = e instanceof ApiError && (e.status === 401 || e.status === 403);
      setDeleteError(wrong ? t('settings.wrongPassword') : t('settings.deleteFailed'));
    } finally {
      setDeleting(false);
    }
  }

  async function handleLogout() {
    // Pushes what is unsynced first; what cannot be saved to the account is said in the dialog (once).
    const lose = user ? await signOutWouldLose(user.id) : false;
    const ok = await confirm({
      title: t('settings.signOutTitle'),
      ...(lose ? { message: t('settings.signOutUnsynced') } : {}),
      confirmLabel: t('settings.signOut'),
      tone: 'destructive',
      icon: LogOut,
    });
    if (!ok) return;
    await logout();
    forgetAccountQueries();
  }

  function openDelete() {
    setDeleteError(null);
    setPassword('');
    setDeleteOpen(true);
  }

  return (
    <>
      <AccountSection accountDeleted={accountDeleted} />

      {user ? (
        <ListRow icon={KeyRound} title={t('account.security.title')} hint={t('account.security.hint')} onPress={() => router.push('/settings/security')} />
      ) : null}

      {user ? (
        <SettingsGroup title={t('settings.signOutGroup')}>
          <ListRow icon={LogOut} title={t('settings.signOut')} onPress={() => void handleLogout()} />
        </SettingsGroup>
      ) : null}

      {user ? (
        <View style={styles.danger}>
          <SectionDivider />
          <Text variant="eyebrow" tone="destructive" accessibilityRole="header">
            {t('settings.dangerZone')}
          </Text>
          <Button label={t('settings.deleteAccount')} icon={Trash2} variant="destructive" onPress={openDelete} />
        </View>
      ) : null}

      <DeleteAccountDialog
        visible={deleteOpen}
        password={password}
        onPasswordChange={setPassword}
        error={deleteError}
        deleting={deleting}
        onConfirm={() => void handleDeleteAccount()}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}

/** Who is signed in and the practice sync, or the guest note with the way in. */
function AccountSection({ accountDeleted }: { accountDeleted: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const user = useAuthStore((s) => s.user);
  const syncStatus = useSyncStatus((s) => s.status);
  const lastOkAt = useSyncStatus((s) => s.lastOkAt);
  const syncing = syncStatus === 'running';

  const syncHint =
    syncStatus === 'idle' || syncing
      ? undefined
      : `${t(syncStatus === 'ok' ? 'settings.syncOk' : syncStatus === 'offline' ? 'settings.syncOffline' : 'settings.syncError')}${
          lastOkAt ? ` · ${t('settings.syncLast', { time: nowTime(new Date(lastOkAt)) })}` : ''
        }`;

  return (
    <SettingsGroup lead={user ? t('settings.syncNote') : undefined}>
      {accountDeleted && !user ? <Notice icon={CircleCheck}>{t('settings.deleted')}</Notice> : null}
      {user ? (
        <>
          <ListRow leading={<ProfileMark size={28} />} title={user.email} ltrTitle hint={t('settings.signedIn')} />
          {/* An action, not a page: a bordered button with no forward arrow (round 9 ت-21). */}
          <View style={styles.sync}>
            <Button label={t('settings.syncNow')} icon={RefreshCw} variant="outline" loading={syncing} onPress={() => void syncPractice(user.id)} />
            {syncHint ? (
              <Text variant="small" tone="muted">
                {syncHint}
              </Text>
            ) : null}
          </View>
        </>
      ) : (
        <View style={styles.guest}>
          <Text variant="small" tone="muted">
            {t('auth.guestNote')}
          </Text>
          <Button label={t('settings.signIn')} onPress={() => router.push('/(auth)/login')} arrow />
        </View>
      )}
    </SettingsGroup>
  );
}

interface DeleteAccountDialogProps {
  visible: boolean;
  password: string;
  onPasswordChange: (value: string) => void;
  error: string | null;
  deleting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Password confirmation for deleting the account. */
function DeleteAccountDialog({ visible, password, onPasswordChange, error, deleting, onConfirm, onClose }: DeleteAccountDialogProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {/* نافذة Modal في أندرويد ترسم من الحافة إلى الحافة (Expo 57) فلا يصغّرها النظام؛ «padding» يرفع الحوار فوق لوحة المفاتيح. */}
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text variant="heading" accessibilityRole="header">
            {t('settings.deleteAccount')}
          </Text>
          <Text variant="small" tone="muted">
            {t('settings.deleteAccountBody')}
          </Text>
          <Field
            label={t('settings.passwordPlaceholder')}
            value={password}
            onChangeText={onPasswordChange}
            secureTextEntry
            reveal="password"
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            error={error}
          />
          <View style={styles.dialogActions}>
            <ButtonPair
              primary={{ label: t('settings.deleteConfirm'), variant: 'destructive', loading: deleting, disabled: !password, onPress: onConfirm }}
              secondary={{ label: t('common.cancel'), onPress: onClose }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
