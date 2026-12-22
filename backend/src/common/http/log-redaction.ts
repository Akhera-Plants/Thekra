/** Query parameters that are secrets: a beta-notes device key owns that device's notes and screenshots (W1-6). */
const SECRET_QUERY_KEYS = ['deviceKey'];
const REDACTED = '[redacted]';

/**
 * pino `redact` paths: secrets in headers and bodies. The proxy secret (`x-thekra-proxy-secret`, W1-1) lets its holder
 * choose the client address of every request, so it never reaches the logs either.
 */
export const LOG_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers["x-thekra-proxy-secret"]',
  'req.body.password',
  'req.body.refreshToken',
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
