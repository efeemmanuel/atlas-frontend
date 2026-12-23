/**
 * Server-only helpers: talk to the Atlas API and keep the tokens in httpOnly cookies.
 * The browser never sees a token; it calls /api/... on this app, which adds it here.
 */
import { cookies, headers } from 'next/headers';

export const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';
export const ACCESS = 'atlas_at';
export const REFRESH = 'atlas_rt';

/** The visitor's address, passed on so the API limits each visitor and not this whole app (see TRUST_PROXY there). */
export async function visitor(): Promise<Record<string, string>> {
  const from = (await headers()).get('x-forwarded-for');
  return from ? { 'x-forwarded-for': from } : {};
}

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

type Tokens = { accessToken: string; refreshToken: string };

/**
 * Refreshes by refresh token, kept for a few seconds after they finish. A refresh token works only once,
 * and using it again signs the user out everywhere, so calls made at the same moment must share one refresh.
 * (Shared within one running server; several servers side by side each have their own.)
 */
const refreshes = new Map<string, Promise<Tokens | Response>>();
const KEEP_MS = 30_000;

async function requestTokens(refreshToken: string): Promise<Tokens | Response> {
  const res = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
  return res.ok ? res.json() : res;
}

/** Swap the refresh token for new tokens. Returns the API's reply when that fails, or null with no session. */
async function refreshTokens(): Promise<'ok' | Response | null> {
  const rt = (await cookies()).get(REFRESH)?.value;
  if (!rt) return null;
  let refresh = refreshes.get(rt);
  if (!refresh) {
    refresh = requestTokens(rt);
    refreshes.set(rt, refresh);
    const forget = () => refreshes.delete(rt);
    // Only a success is kept; after a failure the next call may try again.
    refresh.then((r) => (r instanceof Response ? forget() : setTimeout(forget, KEEP_MS)), forget);
  }
  const result = await refresh;
  if (!(result instanceof Response)) {
    await saveTokens(result);
    return 'ok';
  }
  // The session is over only if the API says so, not when it is busy or down.
  if (result.status === 401 || result.status === 403) await clearTokens();
  return result.clone();
}

/** Calls the API with the signed-in user's token, refreshing once if it has expired. */
export async function callApi(path: string, init: { method?: string; body?: BodyInit | null; contentType?: string | null } = {}) {
  const send = async () => {
    const token = (await cookies()).get(ACCESS)?.value;
    return fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: { ...(await visitor()), ...(init.contentType ? { 'content-type': init.contentType } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: init.body ?? undefined,
      cache: 'no-store',
    });
  };
  let res = await send();
  if (res.status === 401) {
    const refreshed = await refreshTokens();
    if (refreshed === 'ok') res = await send();
    else if (refreshed) res = refreshed;
  }
  return res;
}
