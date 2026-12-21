'use client';

import { useCallback, useEffect, useState } from 'react';

const STEP_PARAM = 'step';

function stepInUrl(): string | null {
  return new URL(window.location.href).searchParams.get(STEP_PARAM);
}

function urlWithStep(step: string | null): URL {
  const url = new URL(window.location.href);
  if (step === null) url.searchParams.delete(STEP_PARAM);
  else url.searchParams.set(STEP_PARAM, step);
  return url;
}

/**
 * خطوات معالجٍ في سجل المتصفح (صاحب المشروع، 2026-12-20: «الرجوع يطلّعنا برّا صفحة بناء العادة»): كل خطوة ينتقل إليها
 * المستخدم مدخلٌ في السجل (`?step=`)، فزر الرجوع في المتصفح وفي الهاتف ينقل إلى الخطوة السابقة بدل أن يخرج من المعالج.
 * الخطوة التي يُفتح عليها المعالج بلا معامل؛ وإن أُعيد تحميل الصفحة على خطوة بعدها بدأ المعالج من أوله، لأن ما أُدخل لا يُحفظ.
 * Next يتابع `pushState` الأصلي ويُبقي `useSearchParams` على الرابط الجديد (docs: linking-and-navigating، Native History API).
 */
export function useStepHistory<S extends string>(entry: S, steps: readonly S[]) {
  const [step, setStep] = useState<S>(entry);

  useEffect(() => {
    if (stepInUrl() !== null) window.history.replaceState(null, '', urlWithStep(null));
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const inUrl = stepInUrl();
      setStep(steps.find((s) => s === inUrl) ?? entry);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [entry, steps]);

  const go = useCallback((to: S) => {
    window.history.pushState(null, '', urlWithStep(to));
    setStep(to);
  }, []);

  /** يرجع مدخلًا واحدًا في السجل إن كانت هذه الخطوة قد دُفعت إليه؛ ويعيد `false` على خطوة الفتح، إذ لا شيء للمعالج قبلها. */
  const back = useCallback((): boolean => {
    if (stepInUrl() === null) return false;
    window.history.back();
    return true;
  }, []);

  return { step, go, back };
}
