/**
 * Headers that tell the API which visitor a route handler is calling for.
 *
 * The handlers under /api/auth run on Vercel, so the API sees the function's address for every visitor and
 * its sign-in limits (5 a minute) were shared by all of them. With AUTH_PROXY_SECRET set on both projects,
 * the API counts per visitor instead (backend ClientIpThrottlerGuard); without it nothing is sent.
 * Vercel sets `x-forwarded-for` itself (a client-sent value is overwritten), so its first entry is the visitor.
 */
export function clientIpHeaders(request: Request): Record<string, string> {
  const secret = process.env.AUTH_PROXY_SECRET?.trim();
  if (!secret) return {};
  const ip = (request.headers.get('x-forwarded-for')?.split(',')[0] ?? request.headers.get('x-real-ip'))?.trim();
  if (!ip) return {};
  return { 'X-Thekra-Client-IP': ip, 'X-Thekra-Proxy-Secret': secret };
}
