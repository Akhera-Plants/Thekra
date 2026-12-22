import type { TBetaNoteKind, TBetaNoteStatus } from './types';

/** `?beta-notes=on` turns the notes layer on for this browser, `?beta-notes=off` turns it off. */
export const BETA_NOTES_QUERY_PARAM = 'beta-notes';
export const BETA_NOTES_ENABLED_KEY = 'thekra.betaNotes.enabled';
/** The random key that owns this browser's notes on the server. */
export const BETA_NOTES_DEVICE_KEY = 'thekra.betaNotes.device';
/** Fired on window when this tab turns the notes on or off. */
export const BETA_NOTES_CHANGE_EVENT = 'thekra:beta-notes';

export const BETA_NOTE_KINDS = ['LOOK', 'WORDING', 'BUG', 'IDEA'] as const satisfies readonly TBetaNoteKind[];
export const BETA_NOTE_STATUSES = ['NEW', 'IN_PROGRESS', 'DONE', 'DEFERRED'] as const satisfies readonly TBetaNoteStatus[];

/** Marks the layer's own UI so a tap on it is never taken as a tap on the page. */
export const BETA_NOTES_UI_ATTR = 'data-beta-notes-ui';

/** What a tap may mark: the nearest of these around the tapped point. */
export const MARKABLE_SELECTOR =
  'a,button,[role=button],input,textarea,select,label,img,svg,h1,h2,h3,h4,h5,h6,p,li,blockquote,figure,[data-slot]';

export const ANCHOR_TEXT_MAX = 160;

/**
 * Pages that name the member's sins: «تخفّف» (leaving a sin) and «توباتي». A note there keeps only where it points,
 * never the marked element's text; the server drops it as well (round 9, W1-15). Matched by prefix (`isPrivateNotePath`).
 */
export const PRIVATE_NOTE_PATH_PREFIXES = ['/practice/leave-sin', '/practice/tawba'] as const;
