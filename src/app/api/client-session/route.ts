/**
 * POST   /api/client-session  a client enters the code on their page: the sign-in goes into an httpOnly cookie, only the address that stays theirs comes back.
 * DELETE /api/client-session  sign out of that page.
 */
import { behindSeal } from '@/lib/seal-server';
import { callApi, clearClients, keepClient } from '@/lib/server-api';

const json = 'application/json';
export const POST = behindSeal(async (req) => {
  const { token, code } = await req.json();
  const res = await callApi(`/client-page/${encodeURIComponent(token)}/enter`, { method: 'POST', body: JSON.stringify({ code }), contentType: json });
  const body = await res.json();
  if (!res.ok) return Response.json(body, { status: res.status });
  await keepClient(body.session, body.days);
  return Response.json({ page: body.page });
});
export const DELETE = behindSeal(async (req) => {
  const { token } = await req.json();
  await callApi(`/client-page/${encodeURIComponent(token)}/session`, { method: 'DELETE' }).catch(() => null);
  await clearClients();
  return Response.json({ left: true });
});
