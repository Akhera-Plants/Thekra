/**
 * The secret of a link sent by e-mail (`/reset-password#token=…`). It comes after «#», so no server or log sees it, and
 * it leaves the address bar as soon as the page has read it: it does not stay in the history or in a copied address.
 */
const TOKEN_HASH = /^#token=([\w-]+)$/;

export function parseLinkToken(hash: string): string | null {
  return TOKEN_HASH.exec(hash)?.[1] ?? null;
}

/** Kept after the address is cleaned, for the page it was opened on only (whatever the language prefix). */
let captured: { page: string; token: string } | null = null;

/** The token of the page now open, or null when its link carried none (cut short, or typed by hand). */
export function readLinkToken(): string | null {
  const page = window.location.pathname.replace(/^\/en(?=\/)/, '');
  const token = parseLinkToken(window.location.hash);
  if (token) captured = { page, token };
  return captured?.page === page ? captured.token : null;
}

export function cleanLinkAddress(): void {
  if (!parseLinkToken(window.location.hash)) return;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
}
