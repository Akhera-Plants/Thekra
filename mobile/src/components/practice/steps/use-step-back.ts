/**
 * The system Back inside a stepper goes one step back, so no input is lost (moved from «أضف»). Set the returned
 * `leaving` ref before navigating away on purpose (after a save): the guard then lets that navigation through.
 */

import { useRef, type RefObject } from 'react';
import { useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';

const BACK_ACTIONS = new Set(['GO_BACK', 'POP']);

export function useStepBack(enabled: boolean, onStepBack: () => void): RefObject<boolean> {
  const navigation = useNavigation();
  const leaving = useRef(false);
  usePreventRemove(enabled, ({ data }) => {
    if (BACK_ACTIONS.has(data.action.type) && !leaving.current) {
      onStepBack();
      return;
    }
    navigation.dispatch(data.action);
  });
  return leaving;
}
