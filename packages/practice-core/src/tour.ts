/**
 * «جولة عاداتي» (owner 2026-12-21): the coach marks over «عاداتي › الكل», the same steps on the website and the app. The
 * first time the page opens, the screen dims except the step's element, and a card beside it explains it with «السابق»,
 * «التالي» and «تخطَّ». Skipping or finishing marks it seen on this device; a quiet link at the page's end replays it.
 * Each client keeps its words in its own messages and marks its targets. A step whose element is not on the page (a
 * member without habits has no «حال يومي» and no habit row) is left out. Pure.
 */

/** The device key of the «seen» mark. Raise the version when the steps change enough to show the tour again. */
export const HABITS_TOUR_STORAGE_KEY = 'thekra.habitsTour.v1';

/**
 * A step: the page's tabs, the week strip, «حال يومي», «أضف», the day's first habit and «رسائلي». In the order the
 * page reads from the top, except «رسائلي», which is a side tool and comes last.
 */
export type HabitsTourStep = 'tabs' | 'week' | 'dayState' | 'add' | 'today' | 'messages';

export const HABITS_TOUR_STEPS: readonly HabitsTourStep[] = ['tabs', 'week', 'dayState', 'add', 'today', 'messages'];
