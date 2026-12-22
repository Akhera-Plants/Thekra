/**
 * Next.js route handler — token refresh.
 *
 * POST /api/auth/refresh
 *   Reads the httpOnly `refresh_token` cookie and exchanges it for a new
 *   access token via the backend. Returns { data: { accessToken, user } }.
 *   On success, rotates the refresh cookie with a new value from the backend.
 *
 * Also called on every page load to restore a session. No cookie means a guest,
 * which is a normal empty result — not an error — so the browser does not log
 * a failed request for signed-out visitors.
 */

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { fetchAuthMeFromBackend } from '@/lib/api/fetch-auth-me';
import { mapAuthUser } from '@/lib/api/map-auth-user';
import { clientIpHeaders } from '@/lib/api/client-ip-headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const COOKIE_NAME = 'refresh_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/**
 * Only a refresh token the API rejects ends the session. A 429 (too many page loads in a minute), a 5xx or
 * an unreachable API is passing, so the cookie stays and the next page load signs the member back in.
 */
function isRejectedRefresh(status: number, code: string | undefined): boolean {
  return status === 401 || (status === 400 && code === 'INVALID_REFRESH_TOKEN');
}

function refreshCookieOptions(secure: boolean) {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: '/api/auth',
    maxAge: COOKIE_MAX_AGE,
  };
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(COOKIE_NAME)?.value;

  if (!refreshToken) {
    return NextResponse.json({ data: null }, { status: 200 });
  }

  const forwardHeaders = clientIpHeaders(request);
  let backendRes: Response;
  try {
    backendRes = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...forwardHeaders },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return NextResponse.json(
      { error: { message: 'Could not reach backend' } },
      { status: 502 },
    );
  }

  const data = (await backendRes.json().catch(() => ({}))) as {
    data?: { accessToken?: string; refreshToken?: string; user?: unknown };
    error?: { message?: string; code?: string };
  };

  if (!backendRes.ok) {
    if (isRejectedRefresh(backendRes.status, data.error?.code)) {
      const cs = await cookies();
      cs.set({ ...refreshCookieOptions(false), value: '', maxAge: 0 });
    }

    return NextResponse.json(
      { error: data.error ?? { message: 'Refresh failed' } },
      { status: backendRes.status },
    );
  }

  const { accessToken, refreshToken: newRefreshToken, user: userFromRefresh } =
    data.data ?? {};

  if (!accessToken) {
    return NextResponse.json(
      { error: { message: 'Unexpected response from backend' } },
      { status: 502 },
    );
  }

  // Always Secure in production, even if a proxy hands us an http:// URL.
  const isSecure = process.env.NODE_ENV === 'production' || request.url.startsWith('https');

  // Rotate refresh cookie if backend issued a new one
  if (newRefreshToken) {
    const cs = await cookies();
    cs.set({ ...refreshCookieOptions(isSecure), value: newRefreshToken });
  }

  const meRaw =
    userFromRefresh ?? (await fetchAuthMeFromBackend(accessToken, forwardHeaders));
  const mappedUser = mapAuthUser(meRaw);
  if (!mappedUser) {
    return NextResponse.json(
      { error: { message: 'Could not load user after refresh' } },
      { status: 502 },
    );
  }

  return NextResponse.json(
    { data: { accessToken, user: mappedUser } },
    { status: 200 },
  );
}
