/**
 * POST   /api/session  sign in: the API's tokens go into httpOnly cookies; only user + business come back.
 * DELETE /api/session  sign out: the refresh token is revoked at the API and the cookies cleared.
 */
import { cookies } from 'next/headers';
import { API_URL, REFRESH, callApi, clearTokens, saveTokens } from '@/lib/server-api';

export async function POST(req: Request) {
  const res = await fetch(`${API_URL}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() });
  const body = await res.json();
  if (!res.ok) return Response.json(body, { status: res.status });
  await saveTokens(body);
  return Response.json({ user: body.user, tenant: body.tenant });
}

export async function DELETE() {
  const rt = (await cookies()).get(REFRESH)?.value;
  if (rt) await callApi('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: rt }), contentType: 'application/json' }).catch(() => null);
  await clearTokens();
  return Response.json({ message: 'Signed out.' });
}
