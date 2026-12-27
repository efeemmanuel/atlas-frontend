/** POST { id }: a platform admin enters a business (the API records it). DELETE: they leave it. */
import { behindSeal } from '@/lib/seal-server';
import { callApi, setEntered } from '@/lib/server-api';

export const POST = behindSeal(async (req) => {
  const { id } = await req.json();
  const res = await callApi(`/platform/tenants/${encodeURIComponent(String(id))}/enter`, { method: 'POST' });
  const body = await res.json();
  if (res.ok) await setEntered(body.id);
  return Response.json(body, { status: res.status });
});

export const DELETE = behindSeal(async () => {
  await setEntered(null);
  return Response.json({ message: 'Left.' });
});
