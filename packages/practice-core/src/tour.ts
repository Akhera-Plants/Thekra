/**
 * «جولة في ذكرى» (owner 2026-12-19): the short first-entry tour over the real screens, the same on the website and the app.
 * The home offers it once in a calm inline card (never an automatic dim layer: research in the PR); «ابدأ الجولة» runs
 * a few spotlight steps, and any answer (start, «لا، شكرًا», Escape) marks it seen on this device. Settings («الإعدادات» /
 * «حسابي») and the web footer replay it. Each client keeps its words in its own messages and marks its targets.
 * Pure.
 */

/** The device key of the «seen» mark. Raise the version when the steps change enough to offer the tour again. */
export const TOUR_STORAGE_KEY = 'thekra.tour.v1';

/** The website replays the tour from its footer and its settings with this link: the home starts it at once. */
export const TOUR_REPLAY_PARAM = 'tour';
export const TOUR_WEB_REPLAY_HREF = `/?${TOUR_REPLAY_PARAM}=1`;

/**
 * The tour's short video, once the owner publishes one: the invitation card shows «شاهد الشرح» only while this is set.
 * Null until then.
 */
export const TOUR_VIDEO_URL: string | null = null;

/** A website step: the reading doors, «عاداتي» in the header, the account (sign-in or the avatar menu). */
export type WebTourStep = 'doors' | 'habits' | 'account';
/** An app step: the «الأبواب» and «عاداتي» tabs, the header's «لحظة مجاهدة» (members), the «حسابي» tab. */
export type AppTourStep = 'doors' | 'habits' | 'moment' | 'account';

export const WEB_TOUR_STEPS: readonly WebTourStep[] = ['doors', 'habits', 'account'];

/**
 * The app's steps in order. «لحظة مجاهدة» is an icon-only button that only a member's header has, so only a member is
 * shown it; it comes before «حسابي», which closes the tour because the replay lives there.
 */
export function appTourSteps(options: { signedIn: boolean }): readonly AppTourStep[] {
  return options.signedIn ? ['doors', 'habits', 'moment', 'account'] : ['doors', 'habits', 'account'];
}
