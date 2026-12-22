/**
 * Screens that name the member's sins: «تخفّف» (sin-program, moment, loops, and every screen under them) and the
 * «توباتي» tab of «عاداتي» (`/habits?tab=tawba`). A note there is saved without a screenshot (round 9, W1-15); the
 * server refuses one on the «تخفّف» paths as well. Pure, so the notes layer and its test read it without the API client.
 */
export const PRIVATE_NOTE_PATH_PREFIXES = ['/practice/sin-program', '/practice/moment', '/practice/loops'] as const;
const PRIVATE_NOTE_TABS: Readonly<Record<string, string>> = { '/habits': 'tawba' };

/** True on a screen of {@link PRIVATE_NOTE_PATH_PREFIXES} (by prefix) or on a private tab (`tab`: the `?tab=` param). */
export function isPrivateNoteScreen(path: string, tab?: string | string[]): boolean {
  if (PRIVATE_NOTE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}-`))) return true;
  const privateTab = PRIVATE_NOTE_TABS[path];
  return privateTab !== undefined && (Array.isArray(tab) ? tab[0] : tab) === privateTab;
}
