/**
 * The one-time move of the device-local «شعبة الأسبوع» switch (`prefs.weekBranch`, round 3) into the synced home
 * sections (practice-core `home.ts`, shared with the website): done when the member had turned it on and has no stored
 * sections yet. «عاداتي › الكل» («المزيد لليوم») and «شعب الإيمان» read the section `week-branch`.
 *
 * Pure.
 */

import { setHomeSectionVisible, type HomeSectionPref } from '@thekra/practice-core';

/**
 * The sections to store for a member whose device had «شعبة الأسبوع» on before it moved into the home sections, or
 * null (nothing to move: the switch was off, or the sections are stored already).
 */
export function weekBranchMigration(stored: readonly HomeSectionPref[] | undefined, weekBranchPref: boolean): HomeSectionPref[] | null {
  if (!weekBranchPref || stored !== undefined) return null;
  return setHomeSectionVisible(null, 'week-branch', true);
}
