/**
 * Marks what a tour step points at (a tab button, the «لحظة مجاهدة» button): the overlay measures it on the screen when
 * its step comes. It draws nothing of its own.
 */

import React, { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { AppTourStep } from '@thekra/practice-core';
import { registerTourTarget, type TourRect } from '@/lib/tour/tour-store';

/** A detached screen (a tab not shown) may never answer a measure: give up after this long. */
const MEASURE_TIMEOUT_MS = 400;

function measureView(view: View | null): Promise<TourRect | null> {
  if (!view) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), MEASURE_TIMEOUT_MS);
    view.measureInWindow((x, y, width, height) => {
      clearTimeout(timer);
      resolve({ x, y, width, height });
    });
  });
}

interface ITourTargetProps {
  step: AppTourStep;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function TourTarget({ step, style, children }: ITourTargetProps) {
  const ref = useRef<View>(null);
  useEffect(() => registerTourTarget(step, () => measureView(ref.current)), [step]);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
