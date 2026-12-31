/**
 * Next.js route handler — change the password.
 *
 * POST /api/auth/password
 *   Proxies { currentPassword, newPassword } with the caller's access token. The API ends every session and answers
 *   with a new one for this browser: its refresh token goes to the httpOnly cookie, as in /api/auth/session.
 */

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { clientIpHeaders } from '@/lib/api/client-ip-headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { currentPassword, newPassword } = (body ?? {}) as { currentPassword?: string; newPassword?: string };
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Both passwords are required' } }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await fetch(`${API_URL}/v1/auth/password/change`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: request.headers.get('Authorization') ?? '',
        ...clientIpHeaders(request),
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  } catch {
    return NextResponse.json({ error: { code: 'BACKEND_UNREACHABLE', message: 'Could not reach backend' } }, { status: 502 });
  }

  const json = (await backendRes.json().catch(() => null)) as {
    data?: { accessToken?: string; refreshToken?: string };
    error?: { message?: string; code?: string };
  } | null;
  if (!backendRes.ok) {
    return NextResponse.json({ error: json?.error ?? { message: 'Password change failed' } }, { status: backendRes.status });
  }
  const { accessToken, refreshToken } = json?.data ?? {};
  if (!accessToken || !refreshToken) {
    return NextResponse.json({ error: { message: 'Unexpected response from backend' } }, { status: 502 });
  }

  const cookieStore = await cookies();
  cookieStore.set({
    name: 'refresh_token',
    value: refreshToken,
    httpOnly: true,
    // Always Secure in production, even if a proxy hands us an http:// URL.
    secure: process.env.NODE_ENV === 'production' || request.url.startsWith('https'),
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
  return NextResponse.json({ data: { accessToken } });
}
