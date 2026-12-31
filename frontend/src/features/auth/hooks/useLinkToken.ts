'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { cleanLinkAddress, readLinkToken } from '../link-token';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** The token of the link that opened this page: `undefined` until the browser has read it, `null` when there is none. */
export function useLinkToken(): string | null | undefined {
  const token = useSyncExternalStore<string | null | undefined>(subscribe, readLinkToken, () => undefined);
  useEffect(cleanLinkAddress, [token]);
  return token;
}
