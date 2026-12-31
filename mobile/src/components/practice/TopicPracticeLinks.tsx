/**
 * The bridges from a topic page to the practice tools (owner: «at every good deed, the option to make it a habit;
 * at every sin, to start leaving it»), read from the practice catalog the hub already caches:
 * - the good deed's «ابدأ عادة» is in components/TopicTemplate.tsx (`DeedHabitAction`);
 * - `SinProgramStart`: «تخفّف من هذه المعصية» on EVERY sin (owner, 2026-11-01: a sin without a written program runs
 *   the common five stages), or — once its program runs — its state, as on the website: «مقفل ✓» while «تخفّف» is
 *   locked, «في خطتك» while it is open (round 6, C-15), the page's ONE action on its title line. The sin goes to the
 *   program page in memory (`setPendingProgram`), never in the route (roadmap §0.2).
 * - `OwnSinStart`: «ذنب آخر» on the sins list: a sin the member names, for a private program.
 * «لحظة مجاهدة» is not on the sin page (C-15: one title-line action, as on the website): it opens from the program, the
 * header button and «عاداتي».
 */

import React, { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Check, ListChecks, LockKeyhole, LockKeyholeOpen, Plus } from 'lucide-react-native';
import { OWN_SIN_NAME_MAX, cleanOwnSinName, isActiveProgram, isHelpOnlySin } from '@thekra/practice-core';
import { isSignedIn, openSignIn, usePracticeAccess } from '@/lib/auth/require-sign-in';
import { setPendingOwnSin, setPendingProgram, usePracticeStore } from '@/lib/practice/practice-store';
import { useSinScreenShield } from '@/lib/practice/use-sin-screen-shield';
import { isVaultUnlocked, useVaultState } from '@/lib/practice/vault-runner';
import { SinCaptureNote } from '@/components/practice/sin/SinCapture';
import { BottomSheet, Button, ButtonPair, Field, Notice, Text } from '@/ui';

const PROGRAM_PATH = '/practice/sin-program';

/** The program page, after sign-in for a guest (practice is for members). */
function openProgramPage() {
  if (isSignedIn()) router.push(PROGRAM_PATH);
  else openSignIn(PROGRAM_PATH);
}

/** The member runs a program for this sin (one on a copy linked to an account is never hinted at without its sign-in). */
function useIsSinInPlan(sin: string): boolean {
  const isProgramShown = usePracticeAccess() === 'open';
  const hasProgram = usePracticeStore((s) => s.store.programs.some((p) => p.sinSlug === sin && isActiveProgram(p)));
  return isProgramShown && hasProgram;
}

/** The page of a sin in the member's plan says so on its title line, so it is not captured, like the «تخفَّف» screens. */
export function SinInPlanCapture({ sin }: { sin: string }) {
  const isInPlan = useIsSinInPlan(sin);
  useSinScreenShield(isInPlan);
  return isInPlan ? <SinCaptureNote /> : null;
}

/**
 * The title line of a sin page (owner round 6, C-15 / C-12): «تخفّف من هذه المعصية» (solid) when no program for it runs,
 * else the program's lock state (outlined; no «أنت مشترك» line): «مقفل ✓» while «تخفّف» is locked (the key is not in
 * memory) — a tap opens a small popup whose «افتح القفل» opens the program, where the fingerprint / face or the privacy
 * code unlocks it (SinProgramGuard) — and «في خطتك» while it is open (a tap opens the program). The sin goes to the program page in memory (`setPendingProgram`), never in the route (roadmap §0.2). Practice is for
 * members: a guest signs in first.
 */
export function SinProgramStart({ sin }: { sin: string }) {
  const { t } = useTranslation();
  const isActive = useIsSinInPlan(sin);
  const status = useVaultState((s) => s.status);
  const unlocked = isVaultUnlocked() || status === 'unlocked';
  const [asking, setAsking] = useState(false);

  function handleOpen() {
    setAsking(false);
    setPendingProgram(sin);
    openProgramPage();
  }

  // A help-only sin offers no program: its page shows the help pointer instead (SinHelpNote).
  if (!isActive && isHelpOnlySin(sin)) return null;
  if (!isActive) return <Button label={t('topic.lightenThisSin')} size="sm" onPress={handleOpen} />;
  if (unlocked) return <Button label={t('topic.sinInPlan')} icon={Check} variant="outline" size="sm" onPress={handleOpen} />;
  return (
    <>
      <Button
        label={t('topic.locked')}
        icon={Check}
        variant="outline"
        size="sm"
        onPress={() => setAsking(true)}
        accessibilityLabel={t('topic.lockedLabel')}
      />
      <BottomSheet
        visible={asking}
        title={t('sinLock.lockedTitle')}
        onClose={() => setAsking(false)}
        footer={
          <ButtonPair
            size="lg"
            primary={{ label: t('topic.unlock'), icon: LockKeyholeOpen, onPress: handleOpen }}
            secondary={{ label: t('common.cancel'), onPress: () => setAsking(false) }}
          />
        }
      >
        <Text variant="body">{t('sinLock.lockedHint')}</Text>
      </BottomSheet>
    </>
  );
}

interface IOwnSinStartProps {
  /** The button's text; «ذنب آخر» when absent («إضافة أخرى» inside the chooser, as in «أضف»). */
  label?: string;
  /** Takes the name instead of opening the program page (the chooser already on it). */
  onName?: (name: string) => void;
  /** The field's text when the sheet opens. */
  initialName?: string;
  /** The list's sin under the typed name (spelling folded), if any, and whether a program for it already runs (round 8: S1). */
  findListed?: (name: string) => { slug: string; name: string; isFollowed: boolean } | null;
  /** Picks that listed sin instead of starting a private program under the same name. */
  onPick?: (slug: string) => void;
}

/**
 * «ذنب آخر» (owner, 2026-12-11: «ذنب غير موجود في القائمة»), on the sins list's title line: a sheet
 * where the member names a sin of their own (1–40 characters) and starts a private program for it. The name goes to the
 * program page in memory (`setPendingOwnSin`), never in a route; from there the flow is the catalog one (a guest signs
 * in, the vault opens, «هل فيها حقٌّ لأحد من الناس؟», the privacy code when the account has none). The name is then kept
 * only inside the program, sealed on the device and in the vault.
 *
 * Inside «تخفّف»'s own chooser (owner 2026-12-19) `onName` takes the name in place, and `initialName` (the search text)
 * fills the field. With `findListed` and `onPick` (round 8: S1) a name the list already has is shown as that sin, and the
 * main button picks it from the list instead; a sin already followed is named, and nothing starts.
 */
export function OwnSinStart({ label, onName, initialName = '', findListed, onPick }: IOwnSinStartProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const cleaned = cleanOwnSinName(name);
  const listed = onPick && findListed ? findListed(name) : null;

  const handleOpen = useCallback(() => {
    setName(cleanOwnSinName(initialName) ?? '');
    setOpen(true);
  }, [initialName]);
  const handleClose = useCallback(() => {
    setOpen(false);
    setName('');
  }, []);
  const handleStart = useCallback(() => {
    if (!cleaned || listed?.isFollowed) return;
    setOpen(false);
    setName('');
    if (listed && onPick) {
      onPick(listed.slug);
      return;
    }
    if (onName) {
      onName(cleaned);
      return;
    }
    setPendingOwnSin(cleaned);
    openProgramPage();
  }, [cleaned, listed, onName, onPick]);

  return (
    <>
      <Button label={label ?? t('sinPicker.own.button')} icon={Plus} variant="outline" size="sm" onPress={handleOpen} />
      <BottomSheet
        visible={open}
        title={t('sinPicker.own.title')}
        onClose={handleClose}
        footer={
          <Button
            label={listed ? t('sinPicker.own.pickListed') : t('sinPicker.own.start')}
            size="lg"
            onPress={handleStart}
            disabled={!cleaned || Boolean(listed?.isFollowed)}
          />
        }
      >
        <Field
          label={t('sinPicker.own.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={OWN_SIN_NAME_MAX}
          autoFocus
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          importantForAutofill="no"
          returnKeyType="done"
          onSubmitEditing={handleStart}
        />
        {listed ? (
          <Notice icon={ListChecks}>
            {t(listed.isFollowed ? 'sinPicker.own.followed' : 'sinPicker.own.listed', { name: listed.name })}
          </Notice>
        ) : (
          <Notice icon={LockKeyhole}>{t('sinPicker.own.privacy')}</Notice>
        )}
      </BottomSheet>
    </>
  );
}
