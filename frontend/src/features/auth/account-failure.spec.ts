import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/types/api';
import { accountFailure, linkFailure } from './account-failure';

const failure = (code: string, status: number) => new ApiError({ code, status, message: '', endpoint: 'POST /x' });

describe('account failures', () => {
  it('names what the account refused', () => {
    expect(accountFailure(failure('INVALID_CREDENTIALS', 401))).toEqual({ scope: 'account', key: 'wrongPassword' });
    expect(accountFailure(failure('EMAIL_NOT_SENT', 503))).toEqual({ scope: 'account', key: 'notSent' });
  });

  it('falls back to the shared message for anything else', () => {
    expect(accountFailure(failure('RATE_LIMIT_EXCEEDED', 429))).toEqual({ scope: 'feedback', key: 'rateLimited' });
    expect(accountFailure(new Error('x'))).toEqual({ scope: 'feedback', key: 'unknown' });
  });

  it('tells a dead link from a failure worth another press', () => {
    expect(linkFailure(failure('LINK_EXPIRED', 400))).toBe('expired');
    expect(linkFailure(failure('RATE_LIMIT_EXCEEDED', 429))).toBeNull();
  });
});
