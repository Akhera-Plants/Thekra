import { ADMIN_KEY_HEADER } from '../guards/admin-api-key.guard.js';
import { PROXY_SECRET_HEADER } from '../guards/client-ip-throttler.guard.js';

/** Query parameters that are secrets: a beta-notes device key owns that device's notes and screenshots (W1-6). */
const SECRET_QUERY_KEYS = ['deviceKey'];
const REDACTED = '[redacted]';

/**
 * Request headers that hold a secret. The guards' own header names are imported, so a header they start reading is
 * redacted under the same name. The proxy secret (`x-thekra-proxy-secret`, W1-1) lets its holder choose the client
 * address of every request; the admin key opens the admin routes.
 */
const SECRET_REQUEST_HEADERS = ['authorization', 'cookie', ADMIN_KEY_HEADER, PROXY_SECRET_HEADER];

/** pino `redact` paths: secret headers of the request, cookies set by the response, and secrets in bodies. */
export const LOG_REDACT_PATHS = [
  ...SECRET_REQUEST_HEADERS.map((name) => `req.headers["${name}"]`),
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.refreshToken',
  'req.body.currentPassword',
  'req.body.newPassword',
  'req.body.token',
];
const SECRET_IN_URL = new RegExp(`([?&](?:${SECRET_QUERY_KEYS.join('|')})=)[^&#]*`, 'g');

interface SerializedRequest {
  url?: string;
  query?: Record<string, unknown>;
}

/**
 * pino-http request serializer: the logged `url` and `query` without secret values. Replaces `query` instead of
 * changing it, because the serialized object shares it with the live request.
 */
export function redactRequestLog<T extends SerializedRequest>(req: T): T {
  if (typeof req.url === 'string') req.url = req.url.replace(SECRET_IN_URL, `$1${REDACTED}`);
  if (req.query && SECRET_QUERY_KEYS.some((key) => key in req.query!)) {
    req.query = { ...req.query, ...Object.fromEntries(SECRET_QUERY_KEYS.filter((key) => key in req.query!).map((key) => [key, REDACTED])) };
  }
  return req;
}
