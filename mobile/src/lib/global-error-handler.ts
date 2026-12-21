/**
 * The last net for a JS error no screen caught: a tap handler, a timer, a store subscriber (owner 2026-12-21: the app
 * must never fall down whole). In a release build React Native ends the app on such an error; here it goes to the log
 * (logcat `ReactNativeJS`) and the person sees one calm toast, while the screen stays as it was. Errors while drawing a
 * screen never reach this: the route error boundaries show them. An error inside native view code (react-native-screens)
 * is not a JS error and cannot be caught here. A rejected promise nobody handled does not end the app, but React Native
 * tracks it only in development: here it is logged too, without a toast.
 */
import i18n from '@/lib/i18n';
import { ApiError } from '@/lib/types/api';
import { toast } from '@/ui';

interface IRejectionTracker {
  enablePromiseRejectionTracker?: (options: { allRejections: boolean; onUnhandled: (id: number, error: unknown) => void }) => void;
}

/**
 * What of an error may go to the log: name, message, the API's code and status, and the stack. Never the error object
 * itself: an `ApiError` keeps the server's details (`rawDetails` holds the member's whole store on a 409).
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return `non-Error ${typeof error}`;
  const api = error instanceof ApiError ? ` [${error.code} ${error.status}]` : '';
  return `${error.name}: ${error.message}${api}${error.stack ? `\n${error.stack}` : ''}`;
}

export function installGlobalErrorHandler(): void {
  // Development keeps React Native's red screen, which points at the line.
  if (__DEV__) return;
  ErrorUtils.setGlobalHandler((error: unknown) => {
    console.error('[GlobalErrorHandler]', describeError(error));
    try {
      toast(i18n.t('errors.unknown'));
    } catch {
      // nothing more to show: the error is in the log
    }
  });
  (globalThis as { HermesInternal?: IRejectionTracker }).HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, error) => console.warn('[UnhandledRejection]', describeError(error)),
  });
}
