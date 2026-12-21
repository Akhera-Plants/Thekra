'use client';

import { useId, useState } from 'react';
import { MailOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  addSelfMessage,
  DEFAULT_SELF_MESSAGE_MOMENTS,
  editSelfMessage,
  messageMoments,
  removeSelfMessage,
  SELF_MESSAGE_MAX_LENGTH,
  SELF_MESSAGE_MOMENTS,
  SELF_MESSAGES_MAX,
  selfMessageError,
  selfMessagePrompt,
  selfMessages,
  setSelfMessageMoments,
  type SelfMessage,
  type SelfMessageMoment,
} from '@thekra/practice-core';
import { Button } from '@/components/shared/kit/button';
import { ActionPair } from '@/components/shared/kit/action-pair';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { formatDigits } from '@/lib/format/digits';
import { formatDateTime } from '@/lib/practice/format';
import { updateHeart } from '@/lib/practice/heart-store';
import { newUuid } from '@/lib/practice/ids';
import { useHeart } from '../../hooks/useHeart';

const DAY_MS = 86_400_000;

/**
 * «رسائلي إلى نفسي» (round 6, C-02c): the pill «رسائلي» in the header of «عاداتي», on every tab (owner 2026-12-11), opening the member's own list — add, edit, delete,
 * at most 10 (practice-core `SELF_MESSAGES_MAX`). Each message says where it shows again by itself (beta notes 2026-12:
 * «لحظة مجاهدة», a slip, a hard day; never a notification). Device-local heart data (never sent). After a save: a toast,
 * back to the list. Delete asks first.
 */
export function SelfMessagesButton() {
  const t = useTranslations('practice.selfMessages');
  const heart = useHeart();
  const [open, setOpen] = useState(false);
  const count = heart?.messages?.length ?? 0;
  return (
    <>
      <Button
        variant="outline"
        tone="primary"
        className="rounded-full text-base"
        icon={<MailOpen aria-hidden />}
        aria-label={count > 0 ? t('buttonLabelCount', { n: formatDigits(count) }) : t('title')}
        onClick={() => setOpen(true)}
        disabled={!heart}
        data-tour="messages"
      >
        {t('button')}
        {count > 0 ? <span className="text-xs tabular-nums text-muted-foreground">{formatDigits(count)}</span> : null}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-lg">
          <DialogHeader className="pe-8">
            <DialogTitle className="leading-8">{t('title')}</DialogTitle>
            <DialogDescription className="leading-7">{t('lead', { max: formatDigits(SELF_MESSAGES_MAX) })}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pe-1">{open && heart ? <SelfMessagesList list={selfMessages(heart)} /> : null}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SelfMessagesList({ list }: { list: SelfMessage[] }) {
  const t = useTranslations('practice.selfMessages');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const [editing, setEditing] = useState<string | 'new' | null>(list.length === 0 ? 'new' : null);
  const [removing, setRemoving] = useState<SelfMessage | null>(null);
  const full = list.length >= SELF_MESSAGES_MAX;
  return (
    <div className="flex flex-col gap-4">
      {editing === 'new' ? (
        <MessageForm
          onCancel={list.length > 0 ? () => setEditing(null) : undefined}
          onSave={(text, showOn) => {
            addMessage(text, showOn);
            toast.success(t('added'));
            setEditing(null);
          }}
        />
      ) : full ? (
        <p className="text-sm leading-7 text-muted-foreground">{t('full', { max: formatDigits(SELF_MESSAGES_MAX) })}</p>
      ) : (
        <Button variant="outline" tone="primary" className="self-start" icon={<Plus aria-hidden />} onClick={() => setEditing('new')}>
          {t('add')}
        </Button>
      )}
      {list.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border border-y border-border">
          {list.map((m) =>
            editing === m.id ? (
              <li key={m.id} className="py-3">
                <MessageForm
                  initial={m.text}
                  initialShowOn={messageMoments(m)}
                  id={m.id}
                  onCancel={() => setEditing(null)}
                  onSave={(text, showOn) => {
                    updateHeart((h) => setSelfMessageMoments(editSelfMessage(h, m.id, text), m.id, showOn));
                    toast.success(t('saved'));
                    setEditing(null);
                  }}
                />
              </li>
            ) : (
              <li key={m.id} className="flex items-start gap-2 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-base leading-8 break-words whitespace-pre-line">{m.text}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(m.updatedAt, locale)}</p>
                  <p className="text-xs text-muted-foreground">{momentsLine(messageMoments(m), t)}</p>
                </div>
                <Button variant="ghost" tone="primary" size="sm" iconOnly icon={<Pencil aria-hidden />} aria-label={t('edit')} onClick={() => setEditing(m.id)} />
                <Button variant="ghost" tone="destructive" size="sm" iconOnly icon={<Trash2 aria-hidden />} aria-label={t('remove')} onClick={() => setRemoving(m)} />
              </li>
            ),
          )}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">{t('count', { n: formatDigits(list.length), max: formatDigits(SELF_MESSAGES_MAX) })}</p>
      <AlertDialog open={removing !== null} onOpenChange={(next) => (next ? undefined : setRemoving(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('removeTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="break-words">{removing?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <ActionPair>
              <Button
                tone="destructive"
                onClick={() => {
                  if (removing) updateHeart((h) => removeSelfMessage(h, removing.id));
                  setRemoving(null);
                  toast.success(t('removed'));
                }}
              >
                {t('removeConfirm')}
              </Button>
              <Button variant="outline" tone="neutral" onClick={() => setRemoving(null)}>
                {t('keep')}
              </Button>
            </ActionPair>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function addMessage(text: string, showOn: readonly SelfMessageMoment[]): void {
  updateHeart((h) => addSelfMessage(h, { id: newUuid(), text, showOn }));
}

/** «تظهر: في لحظة مجاهدة · في اليوم الصعب», or «في القائمة فقط». */
function momentsLine(moments: readonly SelfMessageMoment[], t: ReturnType<typeof useTranslations<'practice.selfMessages'>>): string {
  if (moments.length === 0) return t('showOnNone');
  return t('showOnList', { places: moments.map((m) => t(`showOn.${m}`)).join(' · ') });
}

interface AddSelfMessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** After the save (the dialog closes on its own). */
  onAdded?: () => void;
}

/** «أضف رسالة» on its own (the moment screen, owner round 7): the list's add form in a dialog, then back where it opened. */
export function AddSelfMessageDialog({ open, onOpenChange, onAdded }: AddSelfMessageDialogProps) {
  const t = useTranslations('practice.selfMessages');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pe-8">
          <DialogTitle className="leading-8">{t('add')}</DialogTitle>
          <DialogDescription className="leading-7">{t('lead', { max: formatDigits(SELF_MESSAGES_MAX) })}</DialogDescription>
        </DialogHeader>
        {open ? (
          <MessageForm
            onCancel={() => onOpenChange(false)}
            onSave={(text, showOn) => {
              addMessage(text, showOn);
              toast.success(t('added'));
              onOpenChange(false);
              onAdded?.();
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * One message's field: a short text (≤ 280) with a rotating question as its placeholder (practice-core
 * `selfMessagePrompt`), where it shows again («متى تظهر لك؟», several allowed), then «احفظ» and «إلغاء» as one pair.
 */
export function MessageForm({
  initial = '',
  initialShowOn = DEFAULT_SELF_MESSAGE_MOMENTS,
  id,
  onSave,
  onCancel,
  saveLabel,
}: {
  initial?: string;
  initialShowOn?: readonly SelfMessageMoment[];
  id?: string;
  onSave: (text: string, showOn: SelfMessageMoment[]) => void;
  onCancel?: () => void;
  saveLabel?: string;
}) {
  const t = useTranslations('practice.selfMessages');
  const heart = useHeart();
  const [text, setText] = useState(initial);
  const [showOn, setShowOn] = useState<readonly SelfMessageMoment[]>(initialShowOn);
  const [error, setError] = useState<string | null>(null);
  // A new question each day and after each message written; fixed while the form is open.
  const [prompt] = useState(() => selfMessagePrompt(Math.floor(Date.now() / DAY_MS) + (heart?.messages?.length ?? 0)));
  const fieldId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {t('field')}
      </label>
      <Textarea
        id={fieldId}
        value={text}
        maxLength={SELF_MESSAGE_MAX_LENGTH}
        rows={3}
        placeholder={t(`prompts.${prompt}`)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
      />
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <fieldset className="mt-2 flex flex-col gap-1">
        <legend className="text-sm font-medium">{t('showOnTitle')}</legend>
        {SELF_MESSAGE_MOMENTS.map((moment) => (
          <label key={moment} className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={showOn.includes(moment)}
              onChange={(event) =>
                setShowOn((list) => SELF_MESSAGE_MOMENTS.filter((m) => (m === moment ? event.target.checked : list.includes(m))))
              }
            />
            {t(`showOn.${moment}`)}
          </label>
        ))}
        <p className="text-xs leading-6 text-muted-foreground">{t('showOnHint')}</p>
      </fieldset>
      <ActionPair className="sm:max-w-sm">
        <Button
          onClick={() => {
            const err = heart ? selfMessageError(heart, text, id) : 'empty';
            if (err) {
              setError(t(`errors.${err}`, { max: formatDigits(SELF_MESSAGES_MAX) }));
              return;
            }
            onSave(text, [...showOn]);
          }}
        >
          {saveLabel ?? t('save')}
        </Button>
        {onCancel ? (
          <Button variant="outline" tone="neutral" onClick={onCancel}>
            {t('cancel')}
          </Button>
        ) : null}
      </ActionPair>
    </div>
  );
}
