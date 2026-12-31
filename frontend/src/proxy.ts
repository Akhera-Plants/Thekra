import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { isMissingPath } from './lib/nav/text-address';

const handleI18n = createMiddleware(routing);

/**
 * next-intl's locale routing. An address that cannot exist (no such page, or an id no text, verse, branch or invite can
 * have) keeps the same render («الصفحة غير موجودة») but answers 404: the page's own `notFound()` comes after
 * `[locale]/loading.tsx` starts streaming, which fixes the status at 200 (round 9, و26). A locale redirect (`/ar/…`)
 * stays a redirect.
 */
export default function proxy(request: NextRequest) {
  const response = handleI18n(request);
  if (response.headers.has('location') || !isMissingPath(request.nextUrl.pathname)) return response;
  return new Response(response.body, { status: 404, headers: response.headers });
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
