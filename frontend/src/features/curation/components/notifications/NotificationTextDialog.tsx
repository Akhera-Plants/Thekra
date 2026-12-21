'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { notificationTextProblems, type NotificationTextField } from '@thekra/practice-core';
import { z } from '@/lib/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import type { AdminNotificationKindDto, NotificationWordsDto } from '@/lib/types/api';
import { previewOf, wordsKey, type TNotificationLocale } from '../../lib/notification-texts';
import { useNotificationTextMutations } from '../../hooks/useAdminNotificationTexts';
import { NotificationPreview } from './NotificationPreview';
import { QuoteExcerptPicker, type IPickedQuote } from './QuoteExcerptPicker';

type TWordsKey = 'titleAr' | 'bodyAr' | 'titleEn' | 'bodyEn';
type TFormValues = Record<TWordsKey, string>;

export interface INotificationTextDraft {
  id?: string;
  words: NotificationWordsDto;
  quote: IPickedQuote | null;
}

interface INotificationTextDialogProps {
  kind: AdminNotificationKindDto;
  name: string;
  initial: INotificationTextDraft;
  onClose: () => void;
}

const FIELDS: readonly NotificationTextField[] = ['title', 'body'];
const LOCALES: readonly TNotificationLocale[] = ['ar', 'en'];

/**
 * One text of a kind, saved as a draft for the owner's approval. Only the fields the kind allows are shown; each is
 * checked as the server checks it (practice-core `notificationTextProblems`), with a live phone preview in both languages.
 */
export function NotificationTextDialog({ kind, name, initial, onClose }: INotificationTextDialogProps) {
  const t = useTranslations('admin.notifications');
  const [quote, setQuote] = useState<IPickedQuote | null>(initial.quote);
  const { save } = useNotificationTextMutations();
  const editable = kind.rule.fields;

  const schema = useMemo(
    () =>
      z
        .object({ titleAr: z.string(), bodyAr: z.string(), titleEn: z.string(), bodyEn: z.string() })
        .superRefine((values, ctx) => {
          for (const field of editable) {
            for (const locale of LOCALES) {
              const key = wordsKey(field, locale);
              const problems = notificationTextProblems(kind.kind, field, values[key], { hasQuote: locale === 'ar' && quote !== null });
              if (problems[0]) ctx.addIssue({ code: 'custom', path: [key], message: t(`problems.${problems[0]}`) });
            }
          }
        }),
    [editable, kind.kind, quote, t],
  );
  const form = useForm<TFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      titleAr: initial.words.titleAr ?? '',
      bodyAr: initial.words.bodyAr ?? '',
      titleEn: initial.words.titleEn ?? '',
      bodyEn: initial.words.bodyEn ?? '',
    },
  });
  const values = useWatch({ control: form.control });

  function handleQuote(next: IPickedQuote | null) {
    setQuote(next);
    if (next && !form.getValues('bodyAr').includes('{quote}')) form.setValue('bodyAr', '{quote}');
  }

  const handleSubmit = form.handleSubmit((submitted) => {
    const words: NotificationWordsDto = quote ? { quote: { id: quote.id, excerpt: quote.excerpt } } : {};
    for (const field of editable) for (const locale of LOCALES) words[wordsKey(field, locale)] = submitted[wordsKey(field, locale)].trim();
    save.mutate({ kind: kind.kind, id: initial.id, words }, { onSuccess: onClose });
  });

  const preview = (locale: TNotificationLocale) => previewOf(kind, values as NotificationWordsDto, quote?.line ?? null, locale);
  const vars = [...kind.rule.vars, ...(kind.rule.quote ? ['quote'] : [])];

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{initial.id ? t('editor.editTitle', { kind: name }) : t('editor.newTitle', { kind: name })}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-[1fr_16rem]" noValidate>
            <div className="flex min-w-0 flex-col gap-4">
              {vars.length > 0 ? (
                <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
                  {vars.map((v) => (
                    <li key={v}>
                      <code dir="ltr" className="text-foreground">{`{${v}}`}</code> {t(`editor.vars.${v}`)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {kind.rule.quote ? <QuoteExcerptPicker value={quote} onChange={handleQuote} /> : null}
              {LOCALES.map((locale) => (
                <fieldset key={locale} className="flex flex-col gap-3">
                  <legend className="mb-1 text-sm font-medium">{t(`editor.${locale}`)}</legend>
                  {FIELDS.map((field) =>
                    editable.includes(field) ? (
                      <FormField
                        key={field}
                        control={form.control}
                        name={wordsKey(field, locale)}
                        render={({ field: input }) => (
                          <FormItem>
                            <FormLabel>{t(`editor.${field}`)}</FormLabel>
                            <FormControl>
                              {field === 'title' ? (
                                <Input dir={locale === 'ar' ? 'rtl' : 'ltr'} className={locale === 'ar' ? 'font-arabic-ui' : undefined} {...input} />
                              ) : (
                                <Textarea rows={3} dir={locale === 'ar' ? 'rtl' : 'ltr'} className={locale === 'ar' ? 'font-arabic-ui' : undefined} {...input} />
                              )}
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : (
                      <p key={field} className="text-xs text-muted-foreground">
                        {t('editor.fixedField', { field: t(`editor.${field}`), sample: kind.defaults[locale][field] })}
                      </p>
                    ),
                  )}
                </fieldset>
              ))}
            </div>
            <aside className="flex flex-col gap-4 md:sticky md:top-0 md:self-start">
              <h3 className="text-sm font-medium">{t('editor.preview')}</h3>
              <NotificationPreview locale="ar" {...preview('ar')} />
              <NotificationPreview locale="en" {...preview('en')} />
            </aside>
            <DialogFooter className="md:col-span-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? t('saving') : t('editor.saveDraft')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
