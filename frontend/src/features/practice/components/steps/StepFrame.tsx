'use client';

import type { ReactNode, Ref } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ActionPair } from '@/components/shared/kit/action-pair';
import { Button } from '@/components/shared/kit/button';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { formatDigits } from '@/lib/format/digits';
import { cn } from '@/lib/utils';

interface StepIndicatorProps<S extends string> {
  steps: readonly S[];
  step: S;
  labelOf: (step: S) => string;
  /** The list's name for a screen reader («خطوات إضافة العادة»). */
  label: string;
}

/**
 * The app's step indicator (mobile StepFrame): numbered circles in equal columns with each step's one-word name under
 * it, a hairline joining them (it runs with the reading direction), the done and current steps filled.
 */
export function StepIndicator<S extends string>({ steps, step, labelOf, label }: StepIndicatorProps<S>) {
  const tSetup = useTranslations('practice.setup');
  const index = steps.indexOf(step);
  return (
    <ol aria-label={`${label} · ${tSetup('stepOf', { step: formatDigits(index + 1), total: formatDigits(steps.length) })}`} className="flex w-full max-w-xl">
      {steps.map((s, i) => (
        <li
          key={s}
          aria-current={i === index ? 'step' : undefined}
          className={cn(
            'relative flex min-w-0 flex-1 flex-col items-center gap-1.5',
            // The line from the previous circle's centre to this one's (`end-1/2`: this circle's centre, in both directions).
            i > 0 && 'before:absolute before:end-1/2 before:top-3.5 before:h-px before:w-full',
            i > 0 && (i <= index ? 'before:bg-primary' : 'before:bg-border'),
          )}
        >
          <span
            aria-hidden
            className={cn(
              'relative z-10 flex size-7 items-center justify-center rounded-full border text-sm tabular-nums',
              i <= index ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground',
            )}
          >
            {formatDigits(i + 1)}
          </span>
          <span className={cn('max-w-full truncate px-0.5 text-xs sm:text-sm', i === index ? 'font-medium text-foreground' : 'text-muted-foreground')}>
            {labelOf(s)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export interface StepAction {
  label: string;
  onClick: () => void;
}

/**
 * «السابق» (or «إلغاء» on a first step) at the top of a step (owner round 7: the flow needs a back control you see
 * first): a quiet bordered button (owner round 8: no borderless button) whose arrow points back, to the right in Arabic.
 */
export function StepBack({ action }: { action: StepAction }) {
  return (
    <Button
      variant="outline"
      tone="neutral"
      size="sm"
      className="self-start"
      icon={<ArrowLeft aria-hidden className="rtl:-scale-x-100" />}
      onClick={action.onClick}
    >
      {action.label}
    </Button>
  );
}

interface StepFrameProps<S extends string> extends StepIndicatorProps<S> {
  headingRef: Ref<HTMLHeadingElement>;
  eyebrow?: string;
  title: string;
  /** One action opposite the title, on its line («إضافة أخرى» in «العادة», owner round 8, W6). */
  titleAction?: ReactNode;
  lead?: string;
  example?: string;
  children: ReactNode;
  nextLabel: string;
  /** Runs on «التالي» and on Enter inside a field of the step. */
  onNext: () => void;
  /** The last step's main action has no forward arrow. */
  last?: boolean;
  /** One second action beside the main one («اختر لي»، «احفظ بالمقترح»، «تخطَّ»). */
  secondary?: StepAction | null;
  /** «السابق» (or «إلغاء» on the first step), above the indicator; none when there is nowhere to go back to. */
  back?: StepAction | null;
  /**
   * A long step (the habit list): the actions stay pinned to the bottom of the screen while the list scrolls, so «التالي»
   * is in view as soon as a habit is picked (round 9, و2). The page's own background behind them.
   */
  stickyActions?: boolean;
}

/**
 * One step of a short stepper (the app's StepFrame, our web kit): the indicator, the step's question (focused when the
 * step changes, `headingRef`), one lead line and one example, the fields, then the main action and an optional second
 * one; «السابق» sits above the indicator ({@link StepBack}). The step is a form, so Enter in a field moves on; the
 * parent keeps every value, so going back loses nothing. Used by «أضف عادة» and the periodic-act form.
 */
export function StepFrame<S extends string>({
  steps,
  step,
  labelOf,
  label,
  headingRef,
  eyebrow,
  title,
  titleAction,
  lead,
  example,
  children,
  nextLabel,
  onNext,
  last = false,
  secondary,
  back,
  stickyActions = false,
}: StepFrameProps<S>) {
  const heading = (
    <h2 ref={headingRef} tabIndex={-1} className="text-2xl leading-[1.6] font-medium focus:outline-none sm:text-3xl">
      {title}
    </h2>
  );
  return (
    <div className="flex flex-col gap-7">
      {back ? (
        <div className="-mb-3 flex">
          <StepBack action={back} />
        </div>
      ) : null}
      <StepIndicator steps={steps} step={step} labelOf={labelOf} label={label} />
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          onNext();
        }}
      >
        <div className="flex flex-col gap-1">
          {eyebrow ? (
            <p className="text-sm break-words text-muted-foreground" dir="auto">
              {eyebrow}
            </p>
          ) : null}
          {titleAction ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              {heading}
              {titleAction}
            </div>
          ) : (
            heading
          )}
          {lead ? <p className="max-w-reading text-base leading-8">{lead}</p> : null}
          {example ? <p className="max-w-reading text-sm leading-7 text-muted-foreground">{example}</p> : null}
        </div>
        {children}
        <div
          className={cn(
            'flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center',
            stickyActions && 'sticky bottom-0 z-10 -mx-1 bg-background px-1 pb-4',
          )}
        >
          <ActionPair layout="hug" className="max-sm:[&>*]:flex-1">
            <Button type="submit" icon={last ? undefined : <DirectionalArrow />} iconPosition="end">
              {nextLabel}
            </Button>
            {secondary ? (
              <Button variant="outline" tone="primary" onClick={secondary.onClick}>
                {secondary.label}
              </Button>
            ) : null}
          </ActionPair>
        </div>
      </form>
    </div>
  );
}
