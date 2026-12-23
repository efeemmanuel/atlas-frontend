/**
 * Server-only helpers: talk to the Atlas API and keep the tokens in httpOnly cookies.
 * The browser never sees a token; it calls /api/... on this app, which adds it here.
 */
import { cookies } from 'next/headers';

export const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';
export const ACCESS = 'atlas_at';
export const REFRESH = 'atlas_rt';

const cookieBase = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

export async function saveTokens(t: { accessToken: string; refreshToken: string }) {
  const jar = await cookies();
  jar.set(ACCESS, t.accessToken, { ...cookieBase, maxAge: 60 * 60 });
  jar.set(REFRESH, t.refreshToken, { ...cookieBase, maxAge: 60 * 60 * 24 * 30 });
}

export async function clearTokens() {
  const jar = await cookies();
  jar.delete(ACCESS);
  jar.delete(REFRESH);
}

/** Swap the refresh token for new tokens. False when the session is over. */
export async function refreshTokens(): Promise<boolean> {
  const rt = (await cookies()).get(REFRESH)?.value;
  if (!rt) return false;
  const res = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) });
  if (!res.ok) {
    await clearTokens();
    return false;
  }
  await saveTokens(await res.json());
  return true;
}

/** Calls the API with the signed-in user's token, refreshing once if it has expired. */
export async function callApi(path: string, init: { method?: string; body?: BodyInit | null; contentType?: string | null } = {}) {
  const send = async () => {
    const token = (await cookies()).get(ACCESS)?.value;
    return fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: { ...(init.contentType ? { 'content-type': init.contentType } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: init.body ?? undefined,
      cache: 'no-store',
    });
  };
  let res = await send();
  if (res.status === 401 && (await refreshTokens())) res = await send();
  return res;
}
