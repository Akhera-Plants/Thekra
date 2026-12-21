/** The note itself: its kind (four chips) and the text, for a new note or one the tester opens again. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react-native';
import { BETA_NOTE_KINDS } from '@/lib/api/beta-notes';
import type { BetaNoteDraft } from '@/lib/types/beta-notes';
import { space } from '@/theme';
import { BottomSheet, Button, Chip, ErrorText, Field, Text } from '@/ui';

const EMPTY_DRAFT: BetaNoteDraft = { kind: 'LOOK', body: '' };

export function BetaNoteSheet({
  visible,
  initialDraft,
  isSaving,
  errorMessage,
  onSave,
  onDelete,
  onClose,
}: {
  visible: boolean;
  /** Set when an existing note is open. */
  initialDraft?: BetaNoteDraft;
  isSaving: boolean;
  /**
   * Why the last save or delete failed. Said here, above the buttons: a toast sits under the sheet's modal, so the
   * tester would not see it.
   */
  errorMessage?: string | null;
  onSave: (draft: BetaNoteDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<BetaNoteDraft>(initialDraft ?? EMPTY_DRAFT);
  const [isBodyMissing, setIsBodyMissing] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(initialDraft ?? EMPTY_DRAFT);
    setIsBodyMissing(false);
  }, [visible, initialDraft]);

  function handleSave() {
    const body = draft.body.trim();
    if (!body) {
      setIsBodyMissing(true);
      return;
    }
    onSave({ kind: draft.kind, body });
  }

  return (
    <BottomSheet
      visible={visible}
      title={initialDraft ? t('betaNotes.editTitle') : t('betaNotes.newTitle')}
      onClose={onClose}
      footer={
        <>
          {errorMessage ? <ErrorText>{errorMessage}</ErrorText> : null}
          <Button label={initialDraft ? t('betaNotes.saveEdit') : t('betaNotes.save')} size="lg" loading={isSaving} onPress={handleSave} />
          {onDelete ? <Button label={t('betaNotes.delete')} variant="destructive" icon={Trash2} disabled={isSaving} onPress={onDelete} /> : null}
        </>
      }
    >
      <Text variant="small" tone="muted">
        {t('betaNotes.privacy')}
      </Text>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{t('betaNotes.kindLabel')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {BETA_NOTE_KINDS.map((kind) => (
            <Chip key={kind} label={t(`betaNotes.kinds.${kind}`)} selected={draft.kind === kind} onPress={() => setDraft((d) => ({ ...d, kind }))} />
          ))}
        </View>
      </View>
      <Field
        label={t(`betaNotes.bodyLabel.${draft.kind}`)}
        value={draft.body}
        onChangeText={(body) => {
          setDraft((d) => ({ ...d, body }));
          if (isBodyMissing && body.trim()) setIsBodyMissing(false);
        }}
        multiline
        maxLength={2000}
        style={{ minHeight: 112, textAlignVertical: 'top' }}
        error={isBodyMissing ? t('betaNotes.bodyRequired') : null}
      />
    </BottomSheet>
  );
}
