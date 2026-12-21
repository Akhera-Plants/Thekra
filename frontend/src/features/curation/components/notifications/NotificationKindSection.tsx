'use client';

import { useTranslations } from 'next-intl';
import { Check, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AdminNotificationKindDto, AdminNotificationTextDto, NotificationExcerptSuggestionDto } from '@/lib/types/api';
import { builtInWords, previewOf } from '../../lib/notification-texts';
import { useNotificationTextMutations } from '../../hooks/useAdminNotificationTexts';
import { RowActions } from '../kit/RowActions';
import { StatusBadge } from '../kit/StatusBadge';
import { NotificationPreview } from './NotificationPreview';
import type { INotificationTextDraft } from './NotificationTextDialog';

interface INotificationKindSectionProps {
  kind: AdminNotificationKindDto;
  suggestions: NotificationExcerptSuggestionDto[];
  onEdit: (kind: AdminNotificationKindDto, draft: INotificationTextDraft) => void;
}

/**
 * One kind of «مراجعة التنبيهات»: what it is and when it goes out, its switch for everyone, then its texts as a phone
 * shows them. With no approved text the built-in words go out, shown here until the owner approves or replaces them.
 */
export function NotificationKindSection({ kind, suggestions, onEdit }: INotificationKindSectionProps) {
  const t = useTranslations('admin.notifications');
  const { setKind, save } = useNotificationTextMutations();
  const name = t(`kinds.${kind.kind}.name`);
  const hasApproved = kind.texts.some((text) => text.live !== null);
  const editable = kind.rule.fields.length > 0;
  // A suggestion already written into a text of this kind is not offered again.
  const used = new Set(kind.texts.flatMap((text) => [text.live?.quote, text.draft?.quote]).flatMap((q) => (q ? [`${q.id}|${q.excerpt}`] : [])));
  const offered = suggestions.filter((s) => !used.has(`${s.quote.id}|${s.quote.excerpt}`));

  return (
    <section aria-labelledby={`kind-${kind.kind}`} className="grid gap-x-10 gap-y-4 border-t border-border pt-6 lg:grid-cols-[18rem_1fr]">
      <div className="flex flex-col gap-2">
        <h2 id={`kind-${kind.kind}`} className="text-lg font-semibold">
          {name}
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">{t(`kinds.${kind.kind}.when`)}</p>
        <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            aria-describedby={`kind-${kind.kind}`}
            checked={kind.enabled}
            disabled={setKind.isPending}
            onChange={(e) => setKind.mutate({ kind: kind.kind, enabled: e.target.checked, name })}
          />
          {t('sendsToAll')}
        </label>
        {!kind.enabled ? <StatusBadge label={t('stopped')} tone="danger" /> : null}
      </div>

      <div className={cn('flex min-w-0 flex-col gap-5', !kind.enabled && 'opacity-60')}>
        {hasApproved ? null : (
          <div className="flex flex-col gap-3">
            <TwoLanguages kind={kind} text={null} label={<StatusBadge label={t('builtInUnreviewed')} tone="caution" />} />
            {editable ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="desk-press" disabled={save.isPending} onClick={() => save.mutate({ kind: kind.kind, words: builtInWords(kind), approve: true })}>
                  <Check data-icon="inline-start" aria-hidden />
                  {t('approveBuiltIn')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => onEdit(kind, { words: builtInWords(kind), quote: null })}>
                  <Pencil data-icon="inline-start" aria-hidden />
                  {t('editBuiltIn')}
                </Button>
              </div>
            ) : null}
          </div>
        )}

        {kind.texts.map((text) => (
          <TextItem key={text.id} kind={kind} text={text} name={name} onEdit={onEdit} />
        ))}

        {editable && (hasApproved || kind.texts.length > 0) ? (
          <div>
            <Button size="sm" variant="ghost" onClick={() => onEdit(kind, { words: builtInWords(kind), quote: null })}>
              <Plus data-icon="inline-start" aria-hidden />
              {t('addText')}
            </Button>
            <p className="mt-1 text-xs text-muted-foreground">{t('rotateNote')}</p>
          </div>
        ) : null}

        {offered.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t('suggestions')}</h3>
            <ul className="flex flex-col divide-y divide-border">
              {offered.map((s) => (
                <li key={s.quote.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span dir="rtl" lang="ar" className="font-quran text-lg leading-9">
                    {s.rendered}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEdit(kind, { words: { ...builtInWords(kind), bodyAr: '{quote}' }, quote: { ...s.quote, line: s.rendered } })}
                  >
                    {t('useSuggestion')}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** One text: the approved words, then the edit waiting for approval, with the owner's actions. */
function TextItem({ kind, text, name, onEdit }: { kind: AdminNotificationKindDto; text: AdminNotificationTextDto; name: string; onEdit: INotificationKindSectionProps['onEdit'] }) {
  const t = useTranslations('admin.notifications');
  const { approve, discard, remove } = useNotificationTextMutations();
  const current = text.draft ?? text.live;
  const quoteGone = (text.draft?.quote && !text.draftQuote) || (!text.draft && text.live?.quote && !text.liveQuote);
  const editDraft = () =>
    onEdit(kind, {
      id: text.id,
      words: current ?? {},
      quote: current?.quote ? { ...current.quote, line: (text.draft ? text.draftQuote : text.liveQuote) ?? '' } : null,
    });

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
      {text.live ? <TwoLanguages kind={kind} text={text} label={<StatusBadge label={t('approved')} tone="positive" />} /> : null}
      {text.draft ? <TwoLanguages kind={kind} text={text} draft label={<StatusBadge label={t('waiting')} tone="caution" />} /> : null}
      {quoteGone ? (
        <p role="alert" className="text-sm text-destructive">
          {t('quoteGone')}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {text.draft ? (
          <>
            <Button size="sm" className="desk-press" disabled={approve.isPending || Boolean(quoteGone)} onClick={() => approve.mutate(text.id)}>
              <Check data-icon="inline-start" aria-hidden />
              {t('approve')}
            </Button>
            <Button size="sm" variant="ghost" disabled={discard.isPending} onClick={() => discard.mutate(text.id)}>
              <Undo2 data-icon="inline-start" aria-hidden />
              {text.live ? t('discardEdit') : t('discardNew')}
            </Button>
          </>
        ) : null}
        <div className="ms-auto">
          <RowActions
            label={t('actions')}
            primary={[{ label: t('edit'), icon: Pencil, onSelect: editDraft }]}
            destructive={{
              label: t('delete'),
              icon: Trash2,
              disabled: remove.isPending,
              onSelect: () => remove.mutate(text.id),
              confirmTitle: t('deleteTitle'),
              confirmBody: t('deleteBody', { kind: name }),
              confirmLabel: t('delete'),
              cancelLabel: t('cancel'),
            }}
          />
        </div>
      </div>
    </article>
  );
}

/** The Arabic and English notifications side by side (stacked on a narrow screen). `text: null` = the built-in words. */
function TwoLanguages({ kind, text, draft = false, label }: { kind: AdminNotificationKindDto; text: AdminNotificationTextDto | null; draft?: boolean; label: React.ReactNode }) {
  const words = text ? (draft ? text.draft : text.live) : null;
  const quote = text ? (draft ? text.draftQuote : text.liveQuote) : null;
  return (
    <div className="flex flex-col gap-2">
      {label}
      <div className="grid gap-3 md:grid-cols-2">
        <NotificationPreview locale="ar" {...previewOf(kind, words, quote, 'ar')} />
        <NotificationPreview locale="en" {...previewOf(kind, words, quote, 'en')} />
      </div>
    </div>
  );
}
