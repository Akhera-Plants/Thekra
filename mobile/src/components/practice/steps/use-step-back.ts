/**
 * The system Back inside a stepper goes one step back, so no input is lost (moved from «أضف»). Set the returned
 * `leaving` ref before navigating away on purpose (after a save): the guard then lets that navigation through.
 * تتلقّى `onStepBack` الدالةَ `leave` التي تُمضي الرجوع المحجوز: بها تخرج الخطوة الأولى من الشاشة، بعد تأكيد إن كان
 * المستخدم قد أدخل شيئًا.
 */

import { useRef, type RefObject } from 'react';
import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';

const BACK_ACTIONS = new Set(['GO_BACK', 'POP']);

export function useStepBack(enabled: boolean, onStepBack: (leave: () => void) => void): RefObject<boolean> {
  const navigation = useNavigation();
  const leaving = useRef(false);
  usePreventRemove(enabled, ({ data }) => {
    if (BACK_ACTIONS.has(data.action.type) && !leaving.current) {
      onStepBack(() => {
        leaving.current = true;
        navigation.dispatch(data.action);
      });
      return;
    }
    navigation.dispatch(data.action);
  });
  return leaving;
}
