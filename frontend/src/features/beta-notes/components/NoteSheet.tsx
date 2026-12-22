'use client';

import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';
import { z } from '@/lib/zod';
import { Button } from '@/components/shared/kit/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BETA_NOTE_KINDS, BETA_NOTES_UI_ATTR } from '@/lib/beta-notes/constants';
import type { IBetaNoteDraft, TBetaNoteKind } from '@/lib/beta-notes/types';

const uiAttr = { [BETA_NOTES_UI_ATTR]: '' };

interface INoteSheetProps {
  isOpen: boolean;
  /** Set when an existing note is open; empty for a new one. */
  noteNumber?: number;
  initialDraft?: IBetaNoteDraft;
  /** The text of the first marked element, shown as «النص الحالي» for a wording note. */
  currentText: string;
  isSaving: boolean;
  /** Awaited, so the form stays submitting until the request ends. */
  onSave: (draft: IBetaNoteDraft) => Promise<unknown>;
  onDelete?: () => void;
  onClose: () => void;
}

const DEFAULT_DRAFT: IBetaNoteDraft = { kind: 'LOOK', body: '' };

export function NoteSheet({ isOpen, noteNumber, initialDraft, currentText, isSaving, onSave, onDelete, onClose }: INoteSheetProps) {
  const t = useTranslations('betaNotes');
  const schema = useMemo(
    () => z.object({ kind: z.enum(BETA_NOTE_KINDS), body: z.string().trim().min(1, t('bodyRequired')) }),
    [t],
  );
  const form = useForm<IBetaNoteDraft>({ resolver: zodResolver(schema), defaultValues: initialDraft ?? DEFAULT_DRAFT });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const isEditing = noteNumber !== undefined;

  useEffect(() => {
    if (isOpen) form.reset(initialDraft ?? DEFAULT_DRAFT);
  }, [isOpen, initialDraft, form]);

  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  const handleSubmit = form.handleSubmit(onSave);

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" {...uiAttr} className="mx-auto max-h-[88dvh] max-w-xl overflow-y-auto sm:bottom-4 sm:rounded-2xl sm:border">
        <SheetHeader>
          <SheetTitle>{isEditing ? t('noteTitle', { number: noteNumber }) : t('newTitle')}</SheetTitle>
          <SheetDescription>{t('privacy')}</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5 px-5 pb-5">
            <FormField
              control={form.control}
              name="kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('kindLabel')}</FormLabel>
                  <FormControl>
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      spacing={0}
                      value={field.value}
                      onValueChange={(value) => value && field.onChange(value as TBetaNoteKind)}
                      className="grid w-full grid-cols-4"
                    >
                      {BETA_NOTE_KINDS.map((item) => (
                        <ToggleGroupItem
                          key={item}
                          value={item}
                          className="h-11 data-[state=on]:bg-primary/12 data-[state=on]:text-primary-text"
                        >
                          {t(`kinds.${item}`)}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </FormControl>
                </FormItem>
              )}
            />
            {kind === 'WORDING' && currentText ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">{t('currentText')}</p>
                <blockquote className="rounded-lg border-s-2 border-primary bg-muted/60 px-3 py-2 text-[0.9375rem] leading-7 text-muted-foreground">
                  {currentText}
                </blockquote>
              </div>
            ) : null}
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t(`bodyLabel.${kind}`)}</FormLabel>
                  <FormControl>
                    <Textarea rows={4} className="min-h-28 text-base leading-7" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" className="flex-1" loading={isSaving}>
                {isEditing ? t('saveEdit') : t('save')}
              </Button>
              {onDelete ? (
                <Button variant="outline" tone="destructive" icon={<Trash2 aria-hidden />} disabled={isSaving} onClick={onDelete}>
                  {t('delete')}
                </Button>
              ) : null}
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
