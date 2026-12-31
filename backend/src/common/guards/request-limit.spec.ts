import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { REQUEST_LIMIT_PER_MINUTE, requestLimitByRole } from './request-limit.js';

const SECRET = 'request-limit-spec-secret';

function contextWith(authorization?: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers: authorization ? { authorization } : {} }) }),
  } as unknown as ExecutionContext;
}

function bearer(role: string, secret = SECRET): string {
  return `Bearer ${new JwtService({ secret }).sign({ sub: 'user-1', role })}`;
}

describe('requestLimitByRole', () => {
  const limit = requestLimitByRole(SECRET);

  it('gives an admin the higher limit', () => {
    expect(limit(contextWith(bearer('ADMIN')))).toBe(REQUEST_LIMIT_PER_MINUTE.admin);
  });

  it('gives members, reviewers and visitors the ordinary limit', () => {
    expect(limit(contextWith(bearer('USER')))).toBe(REQUEST_LIMIT_PER_MINUTE.other);
    expect(limit(contextWith(bearer('REVIEWER')))).toBe(REQUEST_LIMIT_PER_MINUTE.other);
    expect(limit(contextWith())).toBe(REQUEST_LIMIT_PER_MINUTE.other);
  });

  it('does not trust an admin token signed with another secret', () => {
    expect(limit(contextWith(bearer('ADMIN', 'someone-else')))).toBe(REQUEST_LIMIT_PER_MINUTE.other);
  });
});
