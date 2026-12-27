/** POST /api/rider-phone  a rider says "this is my phone" on their page: the first one is in, another one asks the office. The phone's key stays in an httpOnly cookie. */
import { guarded } from '@/lib/guard';
import { claimPhone } from '@/lib/server-api';

export const POST = guarded(async (req) => claimPhone(String((await req.json()).token ?? '')));
