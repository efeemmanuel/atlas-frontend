/**
 * POST   /api/session  sign in: the API's tokens go into httpOnly cookies; only user + business come back.
 *                      A code still needed: CODE_BY_EMAIL or CODE_FROM_APP, and the same goes again with `code`.
 * PATCH  /api/session  the same, setting a new password first (needed after a temporary password).
 * DELETE /api/session  sign out: the refresh token is revoked at the API and the cookies cleared.
 */
import { cookies } from 'next/headers';
import { guarded } from '@/lib/guard';
import { REFRESH, callApi, clearTokens, signInAt } from '@/lib/server-api';

const signIn = (path: string) => guarded(async (req) => signInAt(path, await req.json()));

export const POST = signIn('/auth/login');
export const PATCH = signIn('/auth/change-password');

export const DELETE = guarded(async () => {
  const rt = (await cookies()).get(REFRESH)?.value;
  if (rt) await callApi('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: rt }), contentType: 'application/json' }).catch(() => null);
  await clearTokens();
  return Response.json({ message: 'Signed out.' });
});
