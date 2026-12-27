/**
 * The platform admin's session. The tokens go into their own httpOnly cookies.
 * POST    sign in (password, then the authenticator code). The first time it answers { setUp }.
 * PUT     finish setting up: own password and the first code
 * DELETE  sign out
 */
import { cookies } from 'next/headers';
import { behindSeal } from '@/lib/seal-server';
import { callApi, clearTokens, PLATFORM_REFRESH, reachApi, saveTokens, visitor } from '@/lib/server-api';

async function signIn(path: string, req: Request) {
  const res = await reachApi(path, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: await req.text() });
  const body = await res.json();
  if (!res.ok || !body.accessToken) return Response.json(body, { status: res.status });
  await saveTokens(body, true);
  return Response.json({ admin: body.admin });
}

export const POST = behindSeal((req) => signIn('/platform/login', req));
export const PUT = behindSeal((req) => signIn('/platform/set-up', req));

export const DELETE = behindSeal(async () => {
  const rt = (await cookies()).get(PLATFORM_REFRESH)?.value;
  if (rt) await callApi('/platform/logout', { method: 'POST', body: JSON.stringify({ refreshToken: rt }), contentType: 'application/json' }).catch(() => null);
  await clearTokens(true);
  return Response.json({ message: 'Signed out.' });
});
