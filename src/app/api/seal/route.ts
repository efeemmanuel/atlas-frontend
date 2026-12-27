/** GET /api/seal  the public key pages seal with (lib/seal.ts). Asked when needed, never made part of the build. */
import { connection } from 'next/server';
import { publicKey } from '@/lib/seal-server';

export async function GET() {
  await connection();
  return Response.json(publicKey(), { headers: { 'cache-control': 'no-store' } });
}
