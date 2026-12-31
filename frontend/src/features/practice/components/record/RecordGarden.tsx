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
  isPeopleRight,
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

interface RecordGardenProps {
  context: WirdContext;
  from: string;
  to: string;
  /** The current month («هذا الشهر») or an earlier one («ذلك الشهر») in the tapped flower's note. */
  current: boolean;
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
/** The drawing is 24×28: 0.84× on a phone, so a full month takes two lines, and 1.25× from `sm` up, one line. */
const FLOWER_CLASS = 'h-[1.47rem] w-[1.26rem] sm:h-[2.1875rem] sm:w-[1.875rem]';

/**
 * The flower nearest a pointer tap, when the tap falls within a flower's width of it: a tap between two petals still
 * means that flower. Null for the keyboard (no pointer position) or a tap on bare ground.
 */
function nearestFlower(event: MouseEvent<HTMLElement>): string | null {
  if (event.detail === 0) return null;
  let best: { date: string; distance: number } | null = null;
  for (const flower of event.currentTarget.querySelectorAll<HTMLElement | SVGElement>('[data-date]')) {
    const box = flower.getBoundingClientRect();
    const dx = Math.abs(event.clientX - (box.left + box.width / 2));
    const dy = Math.abs(event.clientY - (box.top + box.height / 2));
    if (dx > box.width || dy > box.height) continue;
    const distance = dx * dx + dy * dy;
    if (!best || distance < best.distance) best = { date: flower.dataset.date ?? '', distance };
  }
  return best?.date || null;
}

/** The note's date, kept on one line: a wrapped date leaves its day or year alone on the next line. */
function noteDate(date: string, locale: 'ar' | 'en'): string {
  return formatGregorian(date, locale, true).replace(/ /g, '\u00a0');
}

/**
 * «سجلّي › بستان العادات» (owner request 2026-12-19): the month's beds, one per habit, a flower for each day it was done with any
 * amount, in the order of its days;
 * then «تخفَّف» behind its usual cover (CoveredGate), a flower for each day the sin was left. A missed day draws nothing.
 * A tap on a flower lifts it and opens a short note under its bed: the flower's day and what was planted in the month.
 * A program bed never shows the sin's name; its note names it only after «اعرض الاسم».
 */
export function RecordGarden({ context, from, to, current, empty }: RecordGardenProps) {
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
  // People's rights are not counted: their flowers stand in their bed, with no number beside it nor in the month's total.
  const rights = new Set([...store.plans.filter(isPeopleRight).map((p) => p.id), ...store.programs.filter(isPeopleRight).map((p) => p.sinSlug)]);
  const planted =
    flowerCount(habitBeds.filter((b) => !rights.has(b.planId))) + (programsShown ? flowerCount(programBeds.filter((b) => !rights.has(b.sinSlug))) : 0);
  const pick = (key: string, date: string | null) =>
    setPicked((p) => (date === null ? null : { key, date, tap: (p?.tap ?? 0) + 1 }));
  const shared = { picked, planted, current, onPick: pick };

  if (habitBeds.length === 0 && programBeds.length === 0) return <p className="text-sm leading-7 text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-col gap-6">
      <FlowerSymbols />
      {habitBeds.map((bed) => {
        const plan = store.plans.find((p) => p.id === bed.planId);
        return plan ? <HabitGardenBed key={habitBedKey(bed)} bed={bed} plan={plan} context={context} {...shared} /> : null;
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
  picked: Picked | null;
  planted: number;
  current: boolean;
  onPick: (key: string, date: string | null) => void;
}

/** A habit's bed key: its plan, and its run when a relapse split it into rows («منهجية الزلّات»). */
function habitBedKey(bed: HabitBed): string {
  return bed.run ? `${bed.planId}:${bed.run.from}` : bed.planId;
}

function HabitGardenBed({ bed, plan, context, ...shared }: BedShared & { bed: HabitBed; plan: Plan; context: WirdContext }) {
  const words = usePlanWords(plan, habitOf(plan, context.habits));
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const t = useTranslations('practice.recordTab.garden');
  const key = habitBedKey(bed);
  const isRight = isPeopleRight(plan);
  const picked = shared.picked?.key === key ? shared.picked : null;
  // An old run (before a relapse) keeps its row, with its performed days; the new one says it is a new count.
  const runLine = bed.run?.archived
    ? t('run.past', { count: bed.run.performed, n: formatDigits(bed.run.performed) })
    : bed.run && (plan.method?.runs?.length ?? 0) > 0
      ? t('run.current')
      : undefined;
  const slip = picked !== null && bed.slipDays?.includes(picked.date);
  return (
    <Bed bedKey={key} title={words.title} titleLang={words.titleLang} subtitle={runLine} flowers={bed.flowers} slipDays={bed.slipDays} kind={flowerKind(bed.planId)} isUncounted={isRight} {...shared}>
      {picked ? (
        <GardenNote
          line={t.rich(slip ? 'note.slip' : 'note.habit', { title: words.title, date: noteDate(picked.date, locale), bdi: (chunks) => <bdi lang={words.titleLang}>{chunks}</bdi> })}
          {...shared}
          planted={isRight ? 0 : shared.planted}
          onClose={() => shared.onPick(key, null)}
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
  const programCount = new Set(beds.map((b) => b.index)).size;
  return (
    <>
      {beds.map((bed) => {
        const key = bed.run ? `program-${bed.index}:${bed.run.from}` : `program-${bed.index}`;
        const picked = shared.picked?.key === key ? shared.picked : null;
        const slip = picked !== null && bed.slipDays?.includes(picked.date);
        const hasPastRuns = beds.some((b) => b.index === bed.index && b.run?.archived);
        const runLine = bed.run?.archived
          ? t('run.past', { count: bed.run.performed, n: formatDigits(bed.run.performed) })
          : hasPastRuns
            ? t('run.current')
            : undefined;
        const date = picked ? noteDate(picked.date, locale) : '';
        const isRight = programs.some((p) => p.sinSlug === bed.sinSlug && isPeopleRight(p));
        const showsName = picked !== null && named === `${key}:${picked.date}`;
        const name = showsName ? nameOf(bed.sinSlug) : '';
        const title = programCount > 1 ? t('programTitleNumbered', { n: formatDigits(bed.index + 1) }) : t('programTitle');
        return (
          <Bed key={key} bedKey={key} title={title} subtitle={runLine} flowers={bed.flowers} slipDays={bed.slipDays} kind={flowerKind(`program-${bed.index}`)} isUncounted={isRight} {...shared}>
            {picked ? (
              <GardenNote
                line={
                  slip
                    ? t('note.programSlip', { date })
                    : showsName
                      ? t.rich('note.programNamed', { name, date, bdi: (chunks) => <bdi lang={langOf(name)}>{chunks}</bdi> })
                      : t('note.program', { date })
                }
                action={showsName || slip ? null : { label: t('showName'), onClick: () => setNamed(`${key}:${picked.date}`) }}
                {...shared}
                planted={isRight ? 0 : shared.planted}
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
  /** Under the title: which count of the habit this row is («منهجية الزلّات»). */
  subtitle?: string;
  flowers: readonly string[];
  /** «يوم زلّة»: no flower and no break, a small mark in its place. */
  slipDays?: readonly string[];
  kind: number;
  /** People's rights: the flowers alone, without their number. */
  isUncounted: boolean;
  children: ReactNode;
}

/**
 * One bed: its name and count, then its flowers on a ground line. The whole bed is one button (one stop for the keyboard
 * and the screen reader, a large target); a pointer tap picks the flower under it, the keyboard the latest flower.
 */
function Bed({ bedKey, title, titleLang, subtitle, flowers, slipDays = [], kind, isUncounted, picked, onPick, children }: BedProps) {
  const t = useTranslations('practice.recordTab.garden');
  const count = flowers.length;
  const flowerWords = count > 0 ? t('flowers', { count, n: formatDigits(count) }) : '';
  const slipWords = slipDays.length > 0 ? t('slipDays', { count: slipDays.length, n: formatDigits(slipDays.length) }) : '';
  const countWords = isUncounted ? '' : [flowerWords, slipWords].filter(Boolean).join(' · ');
  const days = [...flowers, ...slipDays].sort();
  const slipMark = (date: string) => (
    <span
      key={date}
      data-date={date}
      aria-hidden
      className={cn('mb-1 h-1.5 w-3 rounded-full bg-muted-foreground/40', chosen?.date === date && 'bg-muted-foreground')}
    />
  );
  const chosen = picked?.key === bedKey ? picked : null;
  const flower = (date: string) => (
    <svg
      key={chosen?.date === date ? `${date}-${chosen.tap}` : date}
      data-date={date}
      aria-hidden
      className={cn('origin-bottom overflow-visible', FLOWER_CLASS, chosen?.date === date && PICKED_FLOWER_CLASS)}
    >
      <use href={`#${ID_PREFIX}${kind}`} />
    </svg>
  );
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onPick(bedKey, nearestFlower(event) ?? days[days.length - 1] ?? null);
  };
  const slips = new Set(slipDays);
  const plot = <span className="flex min-h-[1.5rem] flex-wrap items-end gap-x-0.5 gap-y-1">{days.map((d) => (slips.has(d) ? slipMark(d) : flower(d)))}</span>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-1 text-base font-medium break-words" lang={titleLang}>
            {title}
          </span>
          {subtitle ? <span className="text-sm text-muted-foreground">{subtitle}</span> : null}
        </span>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{countWords}</span>
      </div>
      {days.length > 0 ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label={countWords ? t('bedLabel', { title, flowers: countWords }) : title}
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
  /** The month's flowers; 0 leaves the line out (none, or a flower of people's rights). */
  planted: number;
  current: boolean;
  action?: { label: string; onClick: () => void } | null;
  onClose: () => void;
}

/** The tapped flower's note: its day, then what was planted in the month. Polite: read out without moving the focus. */
function GardenNote({ line, planted, current, action, onClose }: GardenNoteProps) {
  const t = useTranslations('practice.recordTab.garden');
  const tApp = useTranslations('app');
  const garden = t(current ? 'planted.month' : 'planted.monthPast', { count: planted, n: formatDigits(planted) });
  return (
    <div role="status" className="flex items-start gap-2 rounded-xl bg-muted/60 px-4 py-3 motion-safe:animate-reveal-up">
      <p className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-7 text-pretty">
        <span className="font-medium">{line}</span>
        {planted > 0 ? <span className="text-muted-foreground">{garden}</span> : null}
        {action ? (
          <button type="button" onClick={action.onClick} className="outline-button button-wrap self-start px-3 text-sm">
            {action.label}
          </button>
        ) : null}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label={tApp('close')}
        className="-me-2 -mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

