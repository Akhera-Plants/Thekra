'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, SearchX, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';
import { buildSearchRows } from '@thekra/practice-core';
import type { SearchCounts, SearchGroup, SearchListRow, SearchType } from '@/lib/types/api';
import { cn } from '@/lib/utils';
import { useGlobalSearch } from '../hooks/useGlobalSearch';
import { SearchTextItem, SearchTopicItem } from './SearchResultItems';

const CHIPS: ReadonlyArray<{ type: SearchType; label: string; count: keyof SearchCounts | null }> = [
  { type: 'all', label: 'chips.all', count: null },
  { type: 'texts', label: 'chips.texts', count: 'texts' },
  { type: 'good-deeds', label: 'chips.goodDeeds', count: 'goodDeeds' },
  { type: 'sins', label: 'chips.sins', count: 'sins' },
  { type: 'topics', label: 'chips.topics', count: 'topics' },
];

interface IRowGroup {
  group: SearchGroup | null;
  count: number;
  rows: SearchListRow[];
}

const totalOf = (counts: SearchCounts) => counts.texts + counts.goodDeeds + counts.sins + counts.topics;

/** The flat rows cut at their headings, one cmdk group each (a single chip has no heading: one group). */
function groupRows(rows: readonly SearchListRow[]): IRowGroup[] {
  const groups: IRowGroup[] = [];
  for (const row of rows) {
    if (row.kind === 'heading') groups.push({ group: row.group, count: row.count, rows: [] });
    else if (groups.length === 0) groups.push({ group: null, count: 0, rows: [row] });
    else groups[groups.length - 1]!.rows.push(row);
  }
  return groups;
}

/** The focus is in a field: «/» types there instead of opening the search. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * The site's global search (owner, 2026-12-20): a header button, ⌘K / Ctrl+K or «/» opens a dialog that searches
 * texts, good deeds, sins and topics as you type, with the app's filter chips and their counts. Arrow keys move
 * through the results, Enter opens one, and the texts load page by page as the list scrolls.
 */
export function GlobalSearch() {
  const t = useTranslations('search');
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Opening a result moves to its page, where focus starts afresh; any other close returns it to «ابحث» (و21).
  const openedResultRef = useRef(false);
  const handleCloseAutoFocus = useCallback((event: Event) => {
    if (openedResultRef.current) {
      openedResultRef.current = false;
      return;
    }
    event.preventDefault();
    triggerRef.current?.focus();
  }, []);
  const handleResultOpened = useCallback(() => {
    openedResultRef.current = true;
    setOpen(false);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target)) {
        event.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="icon-button theme-button touch-44"
        aria-label={t('openLabel')}
        aria-keyshortcuts="Meta+K Control+K /"
        title={t('shortcut', { key: '/' })}
        onClick={() => setOpen(true)}
      >
        <Search className="size-[19px]" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          onCloseAutoFocus={handleCloseAutoFocus}
          className="top-[8dvh] flex max-h-[84dvh] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl sm:p-0"
        >
          <DialogTitle className="sr-only">{t('title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('description')}</DialogDescription>
          {open ? <SearchPanel onResultOpened={handleResultOpened} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function SearchPanel({ onResultOpened }: { onResultOpened: () => void }) {
  const t = useTranslations('search');
  const router = useRouter();
  const [text, setText] = useState('');
  const [type, setType] = useState<SearchType>('all');
  const search = useGlobalSearch(text, type, true);
  const { data, isPending, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } = search;
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const query = text.trim();
  const firstMeta = data?.pages[0]?.meta;
  const counts = query ? (firstMeta?.counts ?? null) : null;
  const groups = useMemo(() => (query && data ? groupRows(buildSearchRows(data.pages, type)) : []), [data, query, type]);
  const isFirstLoad = Boolean(query) && (search.isDebouncing || isPending) && groups.length === 0;

  // A new query starts at the top of its results.
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [search.query]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { root: listRef.current, rootMargin: '0px 0px 320px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, groups]);

  const handleOpen = useCallback(
    (href: string) => {
      onResultOpened();
      router.push(href);
    },
    [onResultOpened, router],
  );
  const handleType = useCallback((next: SearchType) => {
    setType(next);
    listRef.current?.scrollTo({ top: 0 });
  }, []);

  const otherChip = counts && type !== 'all' ? CHIPS.find((chip) => chip.count && chip.type !== type && counts[chip.count] > 0) : undefined;

  return (
    <Command shouldFilter={false} loop label={t('title')} className="rounded-none! bg-transparent p-0">
      <div className="flex shrink-0 items-center gap-1 border-b border-border p-2">
        <div className="min-w-0 flex-1 [&_[data-slot=command-input-wrapper]]:p-0 [&_[data-slot=input-group]]:h-11! [&_input]:text-base">
          <CommandInput value={text} onValueChange={setText} placeholder={t('placeholder')} maxLength={100} aria-label={t('openLabel')} />
        </div>
        {text ? (
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label={t('clear')} onClick={() => setText('')}>
            <X aria-hidden />
          </Button>
        ) : null}
      </div>

      {query ? (
        <div role="group" aria-label={t('filters')} className="flex shrink-0 gap-2 overflow-x-auto border-b border-border px-3 py-2.5">
          {CHIPS.map((chip) => {
            const count = counts ? (chip.count ? counts[chip.count] : totalOf(counts)) : null;
            // A kind with no result is not offered («الذنوب 0», و38); the chosen one stays so it can be left.
            if (count === 0 && chip.count && chip.type !== type) return null;
            return (
              <button
                key={chip.type}
                type="button"
                aria-pressed={type === chip.type}
                onClick={() => handleType(chip.type)}
                className={cn(
                  'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors',
                  type === chip.type ? 'border-primary bg-accent font-medium text-primary' : 'border-border hover:bg-muted',
                )}
              >
                {t(chip.label)}
                {count !== null ? <span className="text-xs tabular-nums text-muted-foreground">{count}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <p role="status" className="sr-only">
        {counts ? t('status', { count: totalOf(counts) }) : ''}
      </p>
      {query && firstMeta && !firstMeta.textsSearched && (type === 'all' || type === 'texts') ? (
        <p className="shrink-0 border-b border-border px-4 py-2 text-sm text-muted-foreground">{t('oneLetter')}</p>
      ) : null}

      <CommandList ref={listRef} className="max-h-none min-h-0 flex-1 px-2 pb-2">
        {!query ? (
          <SearchNotice icon={<Search aria-hidden />} title={t('idleTitle')} hint={t('idleHint')} />
        ) : isFirstLoad ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('searching')}</p>
        ) : isError && groups.length === 0 ? (
          <SearchNotice icon={<SearchX aria-hidden />} title={t('error')}>
            <Button variant="outline" onClick={() => void refetch()}>
              {t('retry')}
            </Button>
          </SearchNotice>
        ) : groups.length === 0 ? (
          <SearchNotice
            icon={<SearchX aria-hidden />}
            title={t('noResults', { query })}
            hint={
              otherChip?.count && counts
                ? t('noResultsInChip', { query, chip: t(otherChip.label), count: counts[otherChip.count] })
                : t('noResultsHint')
            }
          >
            {otherChip ? (
              <Button variant="outline" onClick={() => handleType(otherChip.type)}>
                {t(otherChip.label)}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setText('')}>
                {t('clear')}
              </Button>
            )}
          </SearchNotice>
        ) : (
          groups.map((group) => (
            <CommandGroup
              key={group.group ?? 'list'}
              heading={group.group ? `${t(`chips.${group.group}`)} · ${group.count}` : undefined}
              className="**:[[cmdk-group-heading]]:pt-3"
            >
              {group.rows.map((row) =>
                row.kind === 'text' ? (
                  <SearchTextItem key={row.key} hit={row.hit} onOpen={handleOpen} />
                ) : row.kind === 'topic' ? (
                  <SearchTopicItem key={row.key} hit={row.hit} onOpen={handleOpen} />
                ) : row.kind === 'more' ? (
                  <CommandItem key={row.key} value={row.key} onSelect={() => handleType(row.type)} className="px-3 text-primary">
                    {t('more', { count: row.count })}
                  </CommandItem>
                ) : null,
              )}
            </CommandGroup>
          ))
        )}
        <div ref={sentinelRef} aria-hidden className="h-px" />
        {isFetchingNextPage ? <p className="py-3 text-center text-sm text-muted-foreground">{t('loadingMore')}</p> : null}
      </CommandList>

      <p className="hidden shrink-0 border-t border-border px-4 py-2 text-xs text-muted-foreground sm:block">{t('keys')}</p>
    </Command>
  );
}

function SearchNotice({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center [&>svg]:size-7 [&>svg]:text-primary">
      {icon}
      <p className="text-base font-medium leading-8">{title}</p>
      {hint ? <p className="max-w-md text-sm leading-7 text-muted-foreground">{hint}</p> : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}
