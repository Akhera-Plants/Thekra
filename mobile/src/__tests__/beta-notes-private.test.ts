/**
 * Screens that name the member's sins get no screenshot in a beta note (round 9, W1-15; cycle 2, ر1 of the UI review):
 * every screen under «تخفّف» by prefix, and the «توباتي» tab of «عاداتي».
 */
import { isPrivateNoteScreen } from '../lib/beta-notes-privacy';

describe('isPrivateNoteScreen', () => {
  it('knows the «تخفّف» screens by prefix', () => {
    for (const path of ['/practice/sin-program', '/practice/sin-program/abc', '/practice/moment', '/practice/loops/x']) {
      expect(isPrivateNoteScreen(path)).toBe(true);
    }
  });

  it('knows the «توباتي» tab of «عاداتي» and no other tab', () => {
    expect(isPrivateNoteScreen('/habits', 'tawba')).toBe(true);
    expect(isPrivateNoteScreen('/habits', ['tawba'])).toBe(true);
    expect(isPrivateNoteScreen('/habits', 'habits')).toBe(false);
    expect(isPrivateNoteScreen('/habits')).toBe(false);
  });

  it('leaves other screens alone', () => {
    for (const path of ['/practice/plan/1', '/practice/momentum', '/sins/ghiba', '/doors']) expect(isPrivateNoteScreen(path, 'tawba')).toBe(false);
  });
});
