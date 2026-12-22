'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { FormattedNumber } from '@/components/shared/FormattedNumber';
import { usePathname } from '@/i18n/navigation';
import { anchorFor, boxOf } from '@/lib/beta-notes/anchor';
import { BETA_NOTES_UI_ATTR } from '@/lib/beta-notes/constants';
import type { IBetaNoteAnchor, IBetaNoteDraft, IPlacedPin } from '@/lib/beta-notes/types';
import { ApiError } from '@/lib/types/api';
import { createSingleFlight } from '@/lib/utils';
import { useAnchorBoxes } from '../hooks/useAnchorBoxes';
import { useBetaNotesData, useBetaNotesMutations } from '../hooks/useBetaNotes';
import { useMarkingMode } from '../hooks/useMarkingMode';
import { MarkingBar } from './MarkingBar';
import { NoteMarks } from './NoteMarks';
import { NoteSheet } from './NoteSheet';

const uiAttr = { [BETA_NOTES_UI_ATTR]: '' };
const NO_ANCHORS: IBetaNoteAnchor[] = [];
/** While marking, every element shows the crosshair, except the notes UI itself. */
const MARKING_CURSOR_CSS = `html[data-beta-marking] body *:not([${BETA_NOTES_UI_ATTR}],[${BETA_NOTES_UI_ATTR}] *){cursor:crosshair!important}`;

/** Beta testers' notes on the live page: a «ملاحظة» button, marking mode, numbered pins and the note sheet. */
export function BetaNotesLayer() {
  const t = useTranslations('betaNotes');
  const isRtl = useLocale() === 'ar';
  const path = usePathname();
  const { notes } = useBetaNotesData(path);
  const { addNote, updateNote, removeNote } = useBetaNotesMutations(path);
  const isSaving = addNote.isPending || updateNote.isPending || removeNote.isPending;
  const [isMarking, setIsMarking] = useState(false);
  const [pendingAnchors, setPendingAnchors] = useState<IBetaNoteAnchor[]>(NO_ANCHORS);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const { selected, hoverBox } = useMarkingMode(isMarking);
  // Room under the page for the floating «ملاحظة», so it never covers the last line or link (round 9, ر14).
  useEffect(() => {
    document.documentElement.setAttribute('data-beta-notes', '');
    return () => document.documentElement.removeAttribute('data-beta-notes');
  }, []);

  const placed = useMemo(
    () => notes.flatMap((note, index) => note.anchors.map((anchor, slot) => ({ note, number: index + 1, slot, anchor }))),
    [notes],
  );
  const placedAnchors = useMemo(() => placed.map((p) => p.anchor), [placed]);
  const pinBoxes = useAnchorBoxes(placedAnchors);
  const pendingBoxes = useAnchorBoxes(pendingAnchors);

  const openNote = notes.find((note) => note.id === openNoteId);
  const openNoteNumber = openNote ? notes.indexOf(openNote) + 1 : undefined;
  const isNewNoteOpen = pendingAnchors.length > 0;

  const pins: IPlacedPin[] = placed.flatMap((p, index) => {
    const box = pinBoxes[index];
    if (!box || (p.slot > 0 && openNoteId !== p.note.id)) return [];
    return [{ key: `${p.note.id}-${p.slot}`, number: p.number, box, isActive: openNoteId === p.note.id, onOpen: () => setOpenNoteId(p.note.id) }];
  });
  const openNoteBoxes = placed.flatMap((p, index) => (p.note.id === openNoteId && pinBoxes[index] ? [pinBoxes[index]] : []));
  const outlines = isMarking ? selected.map(boxOf) : [...pendingBoxes.filter((box) => box !== null), ...openNoteBoxes];
  const openDraft = useMemo<IBetaNoteDraft | undefined>(
    () => (openNote ? { kind: openNote.kind, body: openNote.body } : undefined),
    [openNote],
  );

  const handleStart = useCallback(() => {
    setOpenNoteId(null);
    setIsMarking(true);
  }, []);
  const handleCancelMarking = useCallback(() => setIsMarking(false), []);
  const handleWrite = useCallback(() => {
    setPendingAnchors(selected.map((element) => anchorFor(element, path)));
    setIsMarking(false);
  }, [selected, path]);
  const handleClose = useCallback(() => {
    setPendingAnchors(NO_ANCHORS);
    setOpenNoteId(null);
  }, []);
  // A second «احفظ» before the button turns busy is dropped: one note, one toast (و6).
  const [saveOnce] = useState(createSingleFlight);
  const handleSave = useCallback(
    (draft: IBetaNoteDraft) =>
      saveOnce(async () => {
        try {
          if (openNoteId) await updateNote.mutateAsync({ id: openNoteId, draft });
          else await addNote.mutateAsync({ draft, anchors: pendingAnchors });
          toast(t('saved'));
          handleClose();
        } catch (error) {
          toast.error(t(error instanceof ApiError && error.code === 'NOTES_CLOSED' ? 'closed' : 'saveError'));
        }
      }),
    [saveOnce, openNoteId, pendingAnchors, addNote, updateNote, handleClose, t],
  );
  const handleDelete = useCallback(async () => {
    if (!openNoteId) return;
    try {
      await removeNote.mutateAsync(openNoteId);
      handleClose();
    } catch {
      toast.error(t('saveError'));
    }
  }, [openNoteId, removeNote, handleClose, t]);

  const isSheetOpen = isNewNoteOpen || openNote !== undefined;
  const currentText = (openNote?.anchors[0] ?? pendingAnchors[0])?.text ?? '';

  return (
    <>
      {createPortal(<NoteMarks pins={pins} outlines={outlines} hoverBox={hoverBox} isRtl={isRtl} />, document.body)}
      {isMarking ? (
        <>
          <style>{MARKING_CURSOR_CSS}</style>
          <MarkingBar markedCount={selected.length} onWrite={handleWrite} onCancel={handleCancelMarking} />
        </>
      ) : null}
      {!isMarking && !isSheetOpen ? (
        <button
          {...uiAttr}
          type="button"
          onClick={handleStart}
          aria-label={notes.length > 0 ? t('openWithCount', { count: notes.length }) : undefined}
          className="fixed end-4 bottom-4 z-40 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-popover ps-3.5 pe-4 text-sm font-medium text-foreground shadow-[0_12px_32px_-12px_var(--overlay-shadow)] transition-[transform,background-color] duration-150 hover:bg-muted active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <MessageSquarePlus className="size-[18px] text-primary-text" strokeWidth={1.8} aria-hidden />
          {t('open')}
          {notes.length > 0 ? (
            <span aria-hidden className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs leading-5 text-primary-foreground tabular-nums">
              <FormattedNumber value={notes.length} />
            </span>
          ) : null}
        </button>
      ) : null}
      <NoteSheet
        isOpen={isSheetOpen}
        noteNumber={openNoteNumber}
        initialDraft={openDraft}
        currentText={currentText}
        isSaving={isSaving}
        onSave={handleSave}
        onDelete={openNote ? handleDelete : undefined}
        onClose={handleClose}
      />
    </>
  );
}
