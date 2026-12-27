/** POST /api/session/invitation  somebody invited chose their password: they are signed in like at /api/session. */
import { guarded } from '@/lib/guard';
import { signInAt } from '@/lib/server-api';

export const POST = guarded(async (req) => {
  const { token, password } = await req.json();
  return signInAt('/invitations/accept', { token, password });
});
