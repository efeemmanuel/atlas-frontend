/**
 * POST   /api/session  sign in: the API's tokens go into httpOnly cookies; only user + business come back.
 * PATCH  /api/session  the same, setting a new password first (needed after a temporary password).
 * DELETE /api/session  sign out: the refresh token is revoked at the API and the cookies cleared.
 */
import { cookies } from 'next/headers';
import { behindSeal } from '@/lib/seal-server';
import { REFRESH, callApi, clearTokens, reachApi, saveTokens, visitor } from '@/lib/server-api';

async function signIn(path: string, req: Request) {
  const res = await reachApi(path, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: await req.text() });
  const body = await res.json();
  if (!res.ok) return Response.json(body, { status: res.status });
  await saveTokens(body);
  return Response.json({ user: body.user, tenant: body.tenant });
}

export const POST = behindSeal((req) => signIn('/auth/login', req));
export const PATCH = behindSeal((req) => signIn('/auth/change-password', req));

export const DELETE = behindSeal(async () => {
  const rt = (await cookies()).get(REFRESH)?.value;
  if (rt) await callApi('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: rt }), contentType: 'application/json' }).catch(() => null);
  await clearTokens();
  return Response.json({ message: 'Signed out.' });
});
