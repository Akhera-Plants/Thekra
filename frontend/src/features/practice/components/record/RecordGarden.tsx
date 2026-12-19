'use client';

import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  flowerCount,
  flowerKind,
  flowerPaths,
  FLOWER_BOX,
  FLOWER_KINDS,
  gardenBeds,
  isOwnSin,
  ownSinName,
  type HabitBed,
  type Plan,
  type ProgramBed,
  type SinProgram,
} from '@thekra/practice-core';
import { formatDigits } from '@/lib/format/digits';
import { formatGregorian } from '@/lib/practice/format';
import { langOf } from '@/lib/practice/kinship';
import { limitOptions } from '@/lib/practice/limits';
import { habitOf } from '@/lib/practice/plans';
import { cn } from '@/lib/utils';
import { useSinNames } from '../../hooks/useSinNames';
import type { WirdContext } from '../../hooks/useWirdContext';
import { CoveredGate } from '../lighten/CoveredGate';
import { usePlanWords } from '../plan-words';

/** How the period reads in the tapped flower's note: this week or month, or an earlier one. */
export interface GardenPeriod {
  kind: 'week' | 'month';
  current: boolean;
}

interface RecordGardenProps {
  context: WirdContext;
  from: string;
  to: string;
  period: GardenPeriod;
  /** The week's days: each bed keeps a place per day under the header. Absent in a month: the flowers follow each other. */
  days?: readonly string[];
  /** The week's header row (the days), drawn on the same columns as the beds. */
  header?: ReactNode;
  empty: string;
}

interface Picked {
  key: string;
  date: string;
  /** Changes on every tap, so the same flower blooms again. */
  tap: number;
}

const ID_PREFIX = 'garden-flower-';
/** The tapped flower blooms once and stays fuller than the others while its note is open. */
const PICKED_FLOWER_CLASS = 'motion-safe:animate-garden-bloom [--flower-fill:color-mix(in_oklch,var(--primary-text)_45%,transparent)]';
/**
 * Flower sizes (the drawing is 24×28): a week flower 1.25× on a phone and 1.5× from `sm` up, where a day's column is far
 * wider; a month flower 0.84× on a phone, so a full month takes two lines, and 1.25× from `sm` up, one line.
 */
const WEEK_FLOWER_CLASS = 'h-[2.1875rem] w-[1.875rem] sm:h-[2.625rem] sm:w-[2.25rem]';
const MONTH_FLOWER_CLASS = 'h-[1.47rem] w-[1.26rem] sm:h-[2.1875rem] sm:w-[1.875rem]';

/** The note's date, kept on one line: a wrapped date leaves its day or year alone on the next line. */
function noteDate(date: string, locale: 'ar' | 'en'): string {
  return formatGregorian(date, locale, true).replace(/ /g, '\u00a0');
}

/**
 * «سجلّي» as a garden (owner request 2026-12-19): one bed per habit, a flower for each day it was done with any amount;
 * then «تخفَّف» behind its usual cover (CoveredGate), a flower for each day the sin was left. A missed day draws nothing.
 * A tap on a flower lifts it and opens a short note under its bed: the flower's day and what was planted in the period.
 * A program bed never shows the sin's name; its note names it only after «اعرض الاسم».
 */
export function RecordGarden({ context, from, to, period, days, header, empty }: RecordGardenProps) {
  const { snapshot, today, habits, planDays } = context;
  const { store } = snapshot;
  const beds = useMemo(
    () => gardenBeds(store, from, to, today, { ...planDays, isPeriodicAct: limitOptions(habits).isPeriodicAct }),
    [store, from, to, today, planDays, habits],
  );
  const habitBeds = beds.filter((b): b is HabitBed => b.kind === 'habit');
  const programBeds = beds.filter((b): b is ProgramBed => b.kind === 'program');
  const [picked, setPicked] = useState<Picked | null>(null);
  // The program flowers count only while their beds are open: a total with hidden flowers in it would give them away.
  const [programsShown, setProgramsShown] = useState(false);
  const planted = flowerCount(habitBeds) + (programsShown ? flowerCount(programBeds) : 0);
  const pick = (key: string, date: string | null) =>
    setPicked((p) => (date === null ? null : { key, date, tap: (p?.tap ?? 0) + 1 }));
  const shared = { days, picked, planted, period, onPick: pick };

  if (habitBeds.length === 0 && programBeds.length === 0) return <p className="text-sm leading-7 text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-col gap-6">
      <FlowerSymbols />
      {header}
      {habitBeds.map((bed) => {
        const plan = store.plans.find((p) => p.id === bed.planId);
        return plan ? <HabitGardenBed key={bed.planId} bed={bed} plan={plan} context={context} {...shared} /> : null;
      })}
      {programBeds.length > 0 ? (
        <CoveredGate store={store} as="block">
          {(programs) => <ProgramGardenBeds beds={programBeds} programs={programs} onShown={setProgramsShown} {...shared} />}
        </CoveredGate>
      ) : null}
    </div>
  );
}

/** The three kinds of flower, defined once and drawn with `<use>`. */
function FlowerSymbols() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        {Array.from({ length: FLOWER_KINDS }, (_, kind) => {
          const { outline, heart } = flowerPaths(kind);
          return (
            <symbol key={kind} id={`${ID_PREFIX}${kind}`} viewBox={`0 0 ${FLOWER_BOX.width} ${FLOWER_BOX.height}`}>
              <path d={outline} className="fill-[var(--flower-fill,color-mix(in_oklch,var(--primary-text)_16%,transparent))] stroke-primary-text" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
              {heart ? <path d={heart} className="fill-primary-text" /> : null}
            </symbol>
          );
        })}
      </defs>
    </svg>
  );
}

interface BedShared {
  days?: readonly string[];
  picked: Picked | null;
  planted: number;
  period: GardenPeriod;
  onPick: (key: string, date: string | null) => void;
}

function HabitGardenBed({ bed, plan, context, ...shared }: BedShared & { bed: HabitBed; plan: Plan; context: WirdContext }) {
  const words = usePlanWords(plan, habitOf(plan, context.habits));
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const t = useTranslations('practice.recordTab.garden');
  const picked = shared.picked?.key === bed.planId ? shared.picked : null;
  return (
    <Bed bedKey={bed.planId} title={words.title} titleLang={words.titleLang} flowers={bed.flowers} kind={flowerKind(bed.planId)} {...shared}>
      {picked ? (
        <GardenNote
          line={t.rich('note.habit', { title: words.title, date: noteDate(picked.date, locale), bdi: (chunks) => <bdi lang={words.titleLang}>{chunks}</bdi> })}
          {...shared}
          onClose={() => shared.onPick(bed.planId, null)}
        />
      ) : null}
    </Bed>
  );
}

function ProgramGardenBeds({ beds, programs, onShown, ...shared }: BedShared & { beds: ProgramBed[]; programs: SinProgram[]; onShown: (shown: boolean) => void }) {
  const t = useTranslations('practice.recordTab.garden');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const sins = useSinNames(locale);
  const [named, setNamed] = useState<string | null>(null);
  useEffect(() => {
    onShown(true);
    return () => onShown(false);
  }, [onShown]);
  const nameOf = (slug: string) => {
    if (isOwnSin(slug)) return ownSinName(programs, slug) ?? t('programTitle');
    const sin = sins.data?.find((s) => s.slug === slug);
    return (locale === 'en' ? sin?.name || sin?.nameAr : sin?.nameAr) ?? t('programTitle');
  };
  return (
    <>
      {beds.map((bed) => {
        const key = `program-${bed.index}`;
        const picked = shared.picked?.key === key ? shared.picked : null;
        const date = picked ? noteDate(picked.date, locale) : '';
        const showsName = picked !== null && named === `${key}:${picked.date}`;
        const name = showsName ? nameOf(bed.sinSlug) : '';
        const title = beds.length > 1 ? t('programTitleNumbered', { n: formatDigits(bed.index + 1) }) : t('programTitle');
        return (
          <Bed key={key} bedKey={key} title={title} flowers={bed.flowers} kind={flowerKind(key)} {...shared}>
            {picked ? (
              <GardenNote
                line={
                  showsName
                    ? t.rich('note.programNamed', { name, date, bdi: (chunks) => <bdi lang={langOf(name)}>{chunks}</bdi> })
                    : t('note.program', { date })
                }
                action={showsName ? null : { label: t('showName'), onClick: () => setNamed(`${key}:${picked.date}`) }}
                {...shared}
                onClose={() => {
                  setNamed(null);
                  shared.onPick(key, null);
                }}
              />
            ) : null}
          </Bed>
        );
      })}
    </>
  );
}

interface BedProps extends BedShared {
  bedKey: string;
  title: string;
  titleLang?: string;
  flowers: readonly string[];
  kind: number;
  children: ReactNode;
}

/**
 * One bed: its name and count, then its flowers on a ground line. The whole bed is one button (one stop for the keyboard
 * and the screen reader, a large target); a pointer tap picks the flower under it, the keyboard the latest flower.
 */
function Bed({ bedKey, title, titleLang, flowers, kind, days, picked, onPick, children }: BedProps) {
  const t = useTranslations('practice.recordTab.garden');
  const count = flowers.length;
  const countWords = count > 0 ? t('flowers', { count, n: formatDigits(count) }) : '';
  const chosen = picked?.key === bedKey ? picked : null;
  const flower = (date: string) => (
    <svg
      key={chosen?.date === date ? `${date}-${chosen.tap}` : date}
      data-date={date}
      aria-hidden
      className={cn('origin-bottom overflow-visible', days ? WEEK_FLOWER_CLASS : MONTH_FLOWER_CLASS, chosen?.date === date && PICKED_FLOWER_CLASS)}
    >
      <use href={`#${ID_PREFIX}${kind}`} />
    </svg>
  );
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const hit = (event.target as Element).closest('[data-date]')?.getAttribute('data-date');
    onPick(bedKey, hit ?? flowers[flowers.length - 1] ?? null);
  };
  const plot = days ? (
    <span className="grid grid-cols-7 items-end">
      {days.map((d) => (
        <span key={d} className="flex h-[2.25rem] justify-center sm:h-[2.75rem]">
          {flowers.includes(d) ? flower(d) : null}
        </span>
      ))}
    </span>
  ) : (
    <span className="flex min-h-[1.5rem] flex-wrap items-end gap-x-0.5 gap-y-1">{flowers.map(flower)}</span>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="line-clamp-1 text-base font-medium break-words" lang={titleLang}>
          {title}
        </span>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{countWords}</span>
      </div>
      {count > 0 ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={t('bedLabel', { title, flowers: countWords })}
          aria-expanded={chosen !== null}
          className="block w-full cursor-pointer rounded-lg border-b border-border pb-1 text-start transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {plot}
        </button>
      ) : (
        <div className="border-b border-border pb-1">{plot}</div>
      )}
      {children}
    </div>
  );
}

interface GardenNoteProps {
  line: ReactNode;
  planted: number;
  period: GardenPeriod;
  action?: { label: string; onClick: () => void } | null;
  onClose: () => void;
}

/** The tapped flower's note: its day, then what was planted in the period. Polite: read out without moving the focus. */
function GardenNote({ line, planted, period, action, onClose }: GardenNoteProps) {
  const t = useTranslations('practice.recordTab.garden');
  const tApp = useTranslations('app');
  const key = `planted.${period.kind}${period.current ? '' : 'Past'}` as const;
  const garden = t(key, { count: planted, n: formatDigits(planted) });
  return (
    <div role="status" className="flex items-start gap-2 rounded-xl bg-muted/60 px-4 py-3 motion-safe:animate-reveal-up">
      <p className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-7 text-pretty">
        <span className="font-medium">{line}</span>
        <span className="text-muted-foreground">{garden}</span>
        {action ? (
          <button type="button" onClick={action.onClick} className="min-h-11 self-start text-sm text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            {action.label}
          </button>
        ) : null}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label={tApp('close')}
        className="-me-2 -mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

