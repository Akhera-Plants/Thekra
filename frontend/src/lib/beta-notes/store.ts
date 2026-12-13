import { BETA_NOTES_CHANGE_EVENT, BETA_NOTES_DEVICE_KEY, BETA_NOTES_ENABLED_KEY } from './constants';

/** Whether this browser shows the notes layer, and the device key that owns its notes on the server. */

export function subscribeBetaNotes(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === BETA_NOTES_ENABLED_KEY) onChange();
  };
  window.addEventListener(BETA_NOTES_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(BETA_NOTES_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function isBetaNotesEnabled(): boolean {
  return window.localStorage.getItem(BETA_NOTES_ENABLED_KEY) === '1';
}

export function setBetaNotesEnabled(enabled: boolean): void {
  if (enabled) window.localStorage.setItem(BETA_NOTES_ENABLED_KEY, '1');
  else window.localStorage.removeItem(BETA_NOTES_ENABLED_KEY);
  window.dispatchEvent(new Event(BETA_NOTES_CHANGE_EVENT));
}

/** Created on the first note and kept: a tester sees the notes of this browser, and of his account when signed in. */
export function betaNotesDeviceKey(): string {
  const stored = window.localStorage.getItem(BETA_NOTES_DEVICE_KEY);
  if (stored) return stored;
  const created = crypto.randomUUID();
  window.localStorage.setItem(BETA_NOTES_DEVICE_KEY, created);
  return created;
}
