/**
 * Removing what is personal from this browser (sign-out, account deletion, another account signing in): the practice
 * store with the sealed «تخفَّف» programs and their key, the heart data (intentions, reviews, messages to oneself,
 * pledges), «تذكيراتي», «قضاء الصيام», unsent review drafts and the old «تابع من حيث توقفت» spots. Prayer-time settings and display preferences are not personal data
 * and stay.
 */
import { wipeHeart } from './heart-store';
import { wipeLocalPractice } from './local-store';
import { clearReviewDrafts } from './review-draft';
import { fastingQadaStore, LEGACY_READING_SPOTS_KEY, myRemindersStore } from './screen-stores';

export async function wipeAllLocalPractice(): Promise<void> {
  wipeHeart();
  myRemindersStore.clear();
  fastingQadaStore.clear();
  try {
    window.localStorage.removeItem(LEGACY_READING_SPOTS_KEY);
  } catch {
    // Storage blocked (private mode): nothing was kept.
  }
  clearReviewDrafts();
  await wipeLocalPractice();
}
