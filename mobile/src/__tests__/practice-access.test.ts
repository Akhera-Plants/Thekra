/**
 * Local-first guests (owner 2026-12-11) only for a device copy that belongs to no account: a copy linked to an account is
 * never shown without its sign-in (an expired session, a sign-out that did not finish, someone else holding the phone).
 */
import { practiceAccess } from '../lib/practice/prefs';

describe('practiceAccess', () => {
  it('blocks a copy linked to an account when nobody is signed in', () => {
    expect(practiceAccess('user-a', null)).toBe('signIn');
  });

  it('waits for the session before showing a copy linked to an account', () => {
    expect(practiceAccess('user-a', undefined)).toBe('pending');
  });

  it("opens a guest's own copy (no owner), with or without a session", () => {
    expect(practiceAccess(null, null)).toBe('open');
    expect(practiceAccess(undefined, undefined)).toBe('open');
    expect(practiceAccess(null, 'user-a')).toBe('open');
    expect(practiceAccess('', null)).toBe('open');
  });

  it('opens the copy for its own account', () => {
    expect(practiceAccess('user-a', 'user-a')).toBe('open');
  });

  it('leaves another account to the sync, which wipes that copy first', () => {
    expect(practiceAccess('user-a', 'user-b')).toBe('open');
  });

  it('treats a copy holding «تخفَّف» programs as an account’s, even before its first sync', () => {
    expect(practiceAccess(null, null, true)).toBe('signIn');
    expect(practiceAccess(null, undefined, true)).toBe('pending');
    expect(practiceAccess(null, 'user-a', true)).toBe('open');
  });
});
