import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { isMalformedTextPath } from './lib/nav/text-address';

const handleI18n = createMiddleware(routing);

/**
 * next-intl's locale routing. A verse or hadith address that cannot exist keeps the same render («الصفحة غير موجودة»)
 * but answers 404: the page's own `notFound()` comes after `[locale]/loading.tsx` starts streaming, which fixes the
 * status at 200 (round 9, و26).
 */
export default function proxy(request: NextRequest) {
  const response = handleI18n(request);
  if (!isMalformedTextPath(request.nextUrl.pathname)) return response;
  return new Response(response.body, { status: 404, headers: response.headers });
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
