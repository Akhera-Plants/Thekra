import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanLinkAddress, parseLinkToken, readLinkToken } from './link-token';

function open(pathname: string, hash = '') {
  const location = { pathname, search: '', hash };
  const replaceState = vi.fn(() => {
    location.hash = '';
  });
  vi.stubGlobal('window', { location, history: { state: null, replaceState } });
  return replaceState;
}

afterEach(() => vi.unstubAllGlobals());

describe('link token', () => {
  it('reads a whole token only', () => {
    expect(parseLinkToken('#token=aB-9_z')).toBe('aB-9_z');
    for (const hash of ['', '#token=', '#token=a b', '#section', '#token=a&x=1']) expect(parseLinkToken(hash)).toBeNull();
  });

  it('keeps the token after cleaning the address, also when the language changes', () => {
    const replaceState = open('/reset-password', '#token=one');
    expect(readLinkToken()).toBe('one');
    cleanLinkAddress();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/reset-password');
    expect(readLinkToken()).toBe('one');
    open('/en/reset-password');
    expect(readLinkToken()).toBe('one');
  });

  it('never gives one page’s token to another', () => {
    open('/verify-email', '#token=two');
    expect(readLinkToken()).toBe('two');
    open('/not-me');
    expect(readLinkToken()).toBeNull();
  });
});
