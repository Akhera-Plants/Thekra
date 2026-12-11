'use client';

import type { ReactNode, Ref } from 'react';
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

interface StepFrameProps<S extends string> extends StepIndicatorProps<S> {
  headingRef: Ref<HTMLHeadingElement>;
  eyebrow?: string;
  title: string;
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
  /** «السابق» (or «إلغاء» on the first step); none when there is nowhere to go back to. */
  back?: StepAction | null;
}

/**
 * One step of a short stepper (the app's StepFrame, our web kit): the indicator, the step's question (focused when the
 * step changes, `headingRef`), one lead line and one example, the fields, then the main action, an optional second one
 * and «السابق». The step is a form, so Enter in a field moves on; the parent keeps every value, so going back loses
 * nothing. Used by «أضف عادة» and the periodic-act form.
 */
export function StepFrame<S extends string>({
  steps,
  step,
  labelOf,
  label,
  headingRef,
  eyebrow,
  title,
  lead,
  example,
  children,
  nextLabel,
  onNext,
  last = false,
  secondary,
  back,
}: StepFrameProps<S>) {
  return (
    <div className="flex max-w-3xl flex-col gap-7">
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
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl leading-[1.6] font-medium focus:outline-none sm:text-3xl">
            {title}
          </h2>
          {lead ? <p className="text-base leading-8">{lead}</p> : null}
          {example ? <p className="text-sm leading-7 text-muted-foreground">{example}</p> : null}
        </div>
        {children}
        <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center">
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
          {back ? (
            <Button variant="ghost" tone="neutral" className="self-start sm:ms-auto" onClick={back.onClick}>
              {back.label}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
