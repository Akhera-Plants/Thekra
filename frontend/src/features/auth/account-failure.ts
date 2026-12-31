import { failureKey, type FailureKey } from '@/lib/errors';
import { ApiError } from '@/lib/types/api';

/** What the account endpoints refuse by name; each has a message in `account.error.<key>`. */
const ACCOUNT_FAILURES = {
  INVALID_CREDENTIALS: 'wrongPassword',
  EMAIL_UNCHANGED: 'sameEmail',
  EMAIL_ALREADY_REGISTERED: 'emailTaken',
  EMAIL_DISABLED: 'emailOff',
  EMAIL_NOT_SENT: 'notSent',
} as const;

/** Why a link does not work any more; each has a message in `account.link.<key>`. */
const LINK_FAILURES = {
  LINK_INVALID: 'invalid',
  LINK_USED: 'used',
  LINK_EXPIRED: 'expired',
  LINK_REPLACED: 'replaced',
} as const;

export type AccountFailureKey = (typeof ACCOUNT_FAILURES)[keyof typeof ACCOUNT_FAILURES];
export type LinkFailureKey = (typeof LINK_FAILURES)[keyof typeof LINK_FAILURES];

function lookup<T extends Record<string, string>>(map: T, error: unknown): T[keyof T] | null {
  return error instanceof ApiError && Object.hasOwn(map, error.code) ? (map[error.code] as T[keyof T]) : null;
}

/** The message key under `account.error`, or under `feedback.error` for a failure any request can have. */
export function accountFailure(error: unknown): { scope: 'account'; key: AccountFailureKey } | { scope: 'feedback'; key: FailureKey } {
  const key = lookup(ACCOUNT_FAILURES, error);
  return key ? { scope: 'account', key } : { scope: 'feedback', key: failureKey(error) };
}

/** Null when the failure is not the link's (no connection, too many requests): the same press may work later. */
export function linkFailure(error: unknown): LinkFailureKey | null {
  return lookup(LINK_FAILURES, error);
}
