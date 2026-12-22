/**
 * Beta testers' notes in the app (the website's «ملاحظة» layer, on a phone): a floating button, marking mode (taps
 * on the screen, kept as points 0–1 of its size), a screenshot of the screen with the marks at that moment, and the
 * note sheet. Each tester sees only his own notes (the install's key, and his account when signed in).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { captureScreen } from 'react-native-view-shot';
import { MessageSquarePlus } from 'lucide-react-native';
import {
  BETA_NOTE_SCREENSHOT_MAX,
  createBetaNote,
  deleteBetaNote,
  getMyBetaNotes,
  updateBetaNote,
  uploadBetaNoteScreenshot,
} from '@/lib/api/beta-notes';
import { queryKeys } from '@/lib/query-keys';
import { useBetaNotesStore } from '@/lib/stores/beta-notes-store';
import { ApiError } from '@/lib/types/api';
import type { BetaNote, BetaNoteDraft, BetaNotePoint } from '@/lib/types/beta-notes';
import { radius, space, useStyles, type Theme } from '@/theme';
import { BottomSheet, Icon, ListRow, Text, toast } from '@/ui';
import { BetaNoteSheet } from './BetaNoteSheet';
import { MarkingOverlay } from './MarkingOverlay';

/** Above the tab bar (68 + the safe area, app/(tabs)/_layout.tsx). */
const ABOVE_TAB_BAR = 68 + space.md;
const SHOT_WIDTH = 540;
const QUERY_PARAM = 'beta-notes';
/**
 * Screens of «تخفّف»: a note there is saved without a screenshot, which would show the sin and its program; the server
 * refuses one as well (round 9, W1-15).
 */
const PRIVATE_NOTE_PATHS = ['/practice/sin-program', '/practice/moment', '/practice/loops'];

type Mode = 'idle' | 'marking' | 'capturing';
type OpenSheet = { kind: 'new' } | { kind: 'edit'; note: BetaNote } | { kind: 'list' } | null;

const makeStyles = (t: Theme) => ({
  fab: {
    position: 'absolute' as const,
    end: space.lg,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.sm,
    minHeight: 44,
    paddingStart: space.md,
    paddingEnd: space.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
  },
  badge: { minWidth: 20, paddingHorizontal: 6, borderRadius: radius.full, backgroundColor: t.colors.primary, alignItems: 'center' as const },
});

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

/** The screen as it is now, as a small JPEG in base64; null when it cannot be taken or is too large to send. */
async function takeScreenshot(screen: { width: number; height: number }): Promise<string | null> {
  try {
    const shot = await captureScreen({
      format: 'jpg',
      quality: 0.4,
      result: 'base64',
      width: SHOT_WIDTH,
      height: Math.round((SHOT_WIDTH * screen.height) / screen.width),
    });
    return shot.length <= BETA_NOTE_SCREENSHOT_MAX ? shot : null;
  } catch {
    return null;
  }
}

/** Loads the switch and the device key, follows `thekra://?beta-notes=on|off`, and shows the layer when it is on. */
export function BetaNotesGate() {
  const { t } = useTranslation();
  const { isEnabled, deviceKey, hydrate, setEnabled } = useBetaNotesStore();
  const requested = useGlobalSearchParams<{ [QUERY_PARAM]?: string }>()[QUERY_PARAM];

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!deviceKey || (requested !== 'on' && requested !== 'off')) return;
    const shouldEnable = requested === 'on';
    if (shouldEnable === useBetaNotesStore.getState().isEnabled) return;
    void setEnabled(shouldEnable);
    toast(shouldEnable ? t('betaNotes.enabled') : t('betaNotes.disabled'));
  }, [deviceKey, requested, setEnabled, t]);

  return isEnabled && deviceKey ? <BetaNotesLayer deviceKey={deviceKey} /> : null;
}

function BetaNotesLayer({ deviceKey }: { deviceKey: string }) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const path = usePathname();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('idle');
  const [points, setPoints] = useState<BetaNotePoint[]>([]);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);

  const editDraft = useMemo<BetaNoteDraft | undefined>(
    () => (sheet?.kind === 'edit' ? { kind: sheet.note.kind, body: sheet.note.body } : undefined),
    [sheet],
  );
  const { data: notes = [] } = useQuery({
    queryKey: queryKeys.betaNotes(path),
    queryFn: () => getMyBetaNotes(deviceKey, path),
    staleTime: 60_000,
  });
  // Refreshed in the background: the sheet closes as soon as the note itself is saved.
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.betaNotes(path) });
  };
  const save = useMutation({
    mutationFn: async (draft: BetaNoteDraft) => {
      if (sheet?.kind === 'edit') return updateBetaNote(sheet.note.id, deviceKey, draft);
      const note = await createBetaNote({
        ...draft,
        deviceKey,
        path,
        anchors: points,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        viewport: { width: Math.round(screen.width), height: Math.round(screen.height) },
        appVersion: Constants.expoConfig?.version,
      });
      // Sent after the note, without waiting: the note is kept even when its picture does not reach the server.
      if (screenshot) void uploadBetaNoteScreenshot(note.id, deviceKey, screenshot).catch(() => undefined);
      return note;
    },
    onSuccess,
  });
  const remove = useMutation({ mutationFn: (id: string) => deleteBetaNote(id, deviceKey), onSuccess });

  const failure = save.error ?? remove.error;
  // Notes closed by the team (BETA_NOTES_OPEN) say so; any other failure asks to check the connection.
  const saveErrorKey = failure
    ? failure instanceof ApiError && failure.code === 'NOTES_CLOSED'
      ? 'betaNotes.closed'
      : 'betaNotes.saveError'
    : null;
  const { reset: resetSave } = save;
  const { reset: resetRemove } = remove;
  // A failure said in the sheet belongs to that sheet: the next note opens clean.
  const handleClose = useCallback(() => {
    setSheet(null);
    setPoints([]);
    setScreenshot(null);
    resetSave();
    resetRemove();
  }, [resetSave, resetRemove]);
  const handleStart = useCallback(() => setMode('marking'), []);
  const handleMark = useCallback((point: BetaNotePoint) => setPoints((current) => [...current, point]), []);
  const handleCancel = useCallback(() => {
    setMode('idle');
    setPoints([]);
  }, []);
  const handleWrite = useCallback(async () => {
    if (!PRIVATE_NOTE_PATHS.includes(path)) {
      setMode('capturing');
      await nextFrame();
      setScreenshot(await takeScreenshot(screen));
    }
    setMode('idle');
    setSheet({ kind: 'new' });
  }, [screen, path]);
  const handleSave = useCallback(
    (draft: BetaNoteDraft) => {
      save.mutate(draft, {
        onSuccess: () => {
          toast(t('betaNotes.saved'));
          handleClose();
        },
      });
    },
    [save, t, handleClose],
  );
  const handleDelete = useCallback(() => {
    if (sheet?.kind !== 'edit') return;
    remove.mutate(sheet.note.id, {
      onSuccess: () => {
        toast(t('betaNotes.deleted'));
        handleClose();
      },
    });
  }, [sheet, remove, t, handleClose]);

  if (mode !== 'idle') {
    return (
      <MarkingOverlay
        points={points}
        screen={screen}
        isCapturing={mode === 'capturing'}
        onMark={handleMark}
        onWrite={() => void handleWrite()}
        onCancel={handleCancel}
      />
    );
  }

  return (
    <>
      {sheet === null ? (
        <View style={[styles.fab, { bottom: insets.bottom + ABOVE_TAB_BAR }]}>
          <Pressable
            onPress={handleStart}
            accessibilityRole="button"
            accessibilityLabel={t('betaNotes.openWithCount', { count: notes.length })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}
          >
            <Icon icon={MessageSquarePlus} size={18} tone="link" />
            <Text variant="small" weight="medium">
              {t('betaNotes.open')}
            </Text>
          </Pressable>
          {notes.length > 0 ? (
            <Pressable onPress={() => setSheet({ kind: 'list' })} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('betaNotes.mine')} style={styles.badge}>
              <Text variant="caption" weight="semibold" tone="inverse">
                {String(notes.length)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <BottomSheet visible={sheet?.kind === 'list'} title={t('betaNotes.listTitle')} onClose={handleClose}>
        <View>
          {notes.map((note, index) => (
            <ListRow
              key={note.id}
              title={note.body}
              hint={t(`betaNotes.kinds.${note.kind}`)}
              chevron
              last={index === notes.length - 1}
              onPress={() => setSheet({ kind: 'edit', note })}
            />
          ))}
        </View>
      </BottomSheet>
      <BetaNoteSheet
        visible={sheet?.kind === 'new' || sheet?.kind === 'edit'}
        initialDraft={editDraft}
        isSaving={save.isPending || remove.isPending}
        errorMessage={saveErrorKey ? t(saveErrorKey) : null}
        onSave={handleSave}
        onDelete={sheet?.kind === 'edit' ? handleDelete : undefined}
        onClose={handleClose}
      />
    </>
  );
}
