/**
 * Whether this browser was signed in on its last visit (round 8, F3). The session itself is restored only after the
 * page loads (the refresh cookie is httpOnly and scoped to /api/auth), so the server always draws the guest buttons;
 * a member then saw the header move when the profile mark replaced them. The inline script in the locale layout reads
 * this flag before the header is painted and marks <html data-member>, and the header draws the profile mark's place
 * until the session answers. It holds no account data: only "1" or nothing.
 */
const SESSION_HINT_KEY = 'thekra.session.member';

export const SESSION_HINT_SCRIPT = `try{if(localStorage.getItem('${SESSION_HINT_KEY}'))document.documentElement.dataset.member=''}catch(e){}`;

export function rememberSessionHint(member: boolean) {
  try {
    if (member) window.localStorage.setItem(SESSION_HINT_KEY, '1');
    else window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Storage blocked (private mode): the header falls back to the guest buttons until the session answers.
  }
}

/**
 * A refresh answer that says nothing about the visitor (round 9, و9): no connection (0), too many requests (429) or a
 * server failure (5xx). The cookie stays, so the member is still signed in: the page says it could not check, instead
 * of sending him to «تسجيل الدخول». 401/403 and an empty answer are a guest.
 */
export function isSessionUnknown(status: number): boolean {
  return status === 0 || status === 429 || status >= 500;
}
