/**
 * Server-only helpers: talk to the Atlas API and keep the tokens in httpOnly cookies.
 * The browser never sees a token; it calls /api/... on this app, which adds it here.
 */
import { createHash, randomBytes } from 'crypto';
import { cookies, headers } from 'next/headers';

export const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1';
export const ACCESS = 'atlas_at';
export const REFRESH = 'atlas_rt';
/** The platform admin's own session, kept apart from a business user's in the same browser. */
export const PLATFORM_REFRESH = 'atlas_prt';
/** The business a platform admin has entered. While it is set, the business screens run as them. */
export const ENTERED = 'atlas_in';

interface Who {
  access: string;
  refresh: string;
  refreshPath: string;
  /** Seconds the browser keeps the refresh token. */
  keep: number;
}
const USER: Who = { access: ACCESS, refresh: REFRESH, refreshPath: '/auth/refresh', keep: 60 * 60 * 24 * 30 };
const PLATFORM: Who = { access: 'atlas_pat', refresh: PLATFORM_REFRESH, refreshPath: '/platform/refresh', keep: 60 * 60 * 12 };

/** The business entered, if there is a platform session to be in it with. */
export async function entered(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(PLATFORM_REFRESH) && jar.get(ENTERED)?.value;
}

/** /platform/... always runs as the platform admin; everything else does too while they are inside a business. */
const whoFor = async (path: string) => (path.startsWith('/platform/') || (await entered()) ? PLATFORM : USER);

/** Never got through to the API at all, so sending it again can't do anything twice. */
const NOT_SENT = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'];
const WAITS_MS = [200, 500, 1000, 1500, 2000];

/**
 * fetch() to the API that rides out a restart or a dropped connection. A read is tried again; a change only when
 * it never reached the API. If the API stays away, the answer is a 503 the screens can show.
 */
export async function reachApi(path: string, init: RequestInit = {}): Promise<Response> {
  const read = (init.method ?? 'GET') === 'GET';
  for (let i = 0; ; i++) {
    try {
      return await fetch(`${API_URL}${path}`, { ...init, cache: 'no-store' });
    } catch (e) {
      const cause = (e as { cause?: { code?: string; message?: string } }).cause;
      const notSent = NOT_SENT.includes(cause?.code ?? '');
      if ((read || notSent) && i < WAITS_MS.length) {
        await new Promise((r) => setTimeout(r, WAITS_MS[i]));
        continue;
      }
      console.error(`Atlas API not reached at ${API_URL}: ${cause?.code ?? cause?.message ?? (e as Error).message}`);
      const message = read || notSent ? "Can't reach the Atlas server right now. Try again in a moment." : 'The connection dropped before Atlas answered. Check whether your change was saved before trying again.';
      return Response.json({ code: 'API_UNREACHABLE', message }, { status: 503 });
    }
  }
}

/** The visitor's address, passed on so the API limits each visitor and not this whole app (see TRUST_PROXY there). */
export async function visitor(): Promise<Record<string, string>> {
  const from = (await headers()).get('x-forwarded-for');
  return from ? { 'x-forwarded-for': from } : {};
}

const cookieBase = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

export async function saveTokens(t: { accessToken: string; refreshToken: string }, platform = false) {
  const jar = await cookies();
  const who = platform ? PLATFORM : USER;
  jar.set(who.access, t.accessToken, { ...cookieBase, maxAge: 60 * 60 });
  jar.set(who.refresh, t.refreshToken, { ...cookieBase, maxAge: who.keep });
  // Signing in as someone from a business means seeing it as them.
  if (!platform) jar.delete(ENTERED);
}

export async function clearTokens(platform = false) {
  const jar = await cookies();
  const who = platform ? PLATFORM : USER;
  jar.delete(who.access);
  jar.delete(who.refresh);
  if (platform) jar.delete(ENTERED);
}

/** Clients who signed in on their own page (/s/<token>), the last one first: one browser can be a client of several businesses. */
const CLIENTS = 'atlas_client', MOST_CLIENTS = 5;
export async function keepClient(session: string, days: number) {
  const jar = await cookies();
  jar.set(CLIENTS, [session, ...(jar.get(CLIENTS)?.value.split('.') ?? [])].slice(0, MOST_CLIENTS).join('.'), { ...cookieBase, maxAge: days * 86_400 });
}
export const clearClients = async () => void (await cookies()).delete(CLIENTS);
const clientOf = async (path: string): Promise<Record<string, string>> => {
  const client = path.startsWith('/client-page/') && (await cookies()).get(CLIENTS)?.value;
  return client ? { 'x-client-session': client } : {};
};

/** The key of a rider's phone: their page (/r/<token>) opens on one phone only. Browsers keep a cookie 400 days at most, so each opening starts that again. */
const RIDER = 'atlas_rider', KEEP_RIDER = 60 * 60 * 24 * 400;
const riderOf = async (path: string): Promise<Record<string, string>> => {
  if (!/^\/(rider-page|delivery-links)\//.test(path)) return {};
  const jar = await cookies(), key = jar.get(RIDER)?.value;
  if (!key) return {};
  if (path.startsWith('/rider-page/')) jar.set(RIDER, key, { ...cookieBase, maxAge: KEEP_RIDER });
  return { 'x-rider-phone': key };
};
export async function claimPhone(token: string): Promise<Response> {
  const jar = await cookies();
  if (!jar.get(RIDER)) jar.set(RIDER, randomBytes(24).toString('base64url'), { ...cookieBase, maxAge: KEEP_RIDER });
  const res = await callApi(`/rider-page/${encodeURIComponent(token)}/phone`, { method: 'POST', body: JSON.stringify({ name: await deviceName() }), contentType: 'application/json' });
  return Response.json(await res.json(), { status: res.status });
}

export async function setEntered(id: string | null) {
  const jar = await cookies();
  if (id) jar.set(ENTERED, id, { ...cookieBase, maxAge: PLATFORM.keep });
  else jar.delete(ENTERED);
}

type Tokens = { accessToken: string; refreshToken: string };

/**
 * Refreshes by refresh token, kept for a few seconds after they finish. A refresh token works only once,
 * and using it again signs the user out everywhere, so calls made at the same moment must share one refresh.
 * (Shared within one running server; several servers side by side each have their own.)
 */
const refreshes = new Map<string, Promise<Tokens | Response>>();
const KEEP_MS = 30_000;

async function requestTokens(path: string, refreshToken: string): Promise<Tokens | Response> {
  const res = await reachApi(path, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
  return res.ok ? res.json() : res;
}

/** Swap the refresh token for new tokens. Returns the API's reply when that fails, or null with no session. */
async function refreshTokens(who: Who): Promise<'ok' | Response | null> {
  const rt = (await cookies()).get(who.refresh)?.value;
  if (!rt) return null;
  let refresh = refreshes.get(rt);
  if (!refresh) {
    refresh = requestTokens(who.refreshPath, rt);
    refreshes.set(rt, refresh);
    const forget = () => refreshes.delete(rt);
    // Only a success is kept; after a failure the next call may try again.
    refresh.then((r) => (r instanceof Response ? forget() : setTimeout(forget, KEEP_MS)), forget);
  }
  const result = await refresh;
  if (!(result instanceof Response)) {
    const jar = await cookies();
    jar.set(who.access, result.accessToken, { ...cookieBase, maxAge: 60 * 60 });
    jar.set(who.refresh, result.refreshToken, { ...cookieBase, maxAge: who.keep });
    return 'ok';
  }
  // The session is over only if the API says so, not when it is busy or down.
  if (result.status === 401 || result.status === 403) await clearTokens(who === PLATFORM);
  return result.clone();
}

/** Calls the API with the signed-in user's token, refreshing once if it has expired. */
export async function callApi(path: string, init: { method?: string; body?: BodyInit | null; contentType?: string | null } = {}) {
  const who = await whoFor(path);
  const tenant = path.startsWith('/platform/') ? undefined : await entered();
  const send = async () => {
    const token = (await cookies()).get(who.access)?.value;
    return reachApi(path, {
      method: init.method ?? 'GET',
      headers: { ...(await visitor()), ...(init.contentType ? { 'content-type': init.contentType } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(tenant ? { 'x-atlas-tenant': tenant } : {}), ...(await clientOf(path)), ...(await riderOf(path)) },
      body: init.body ?? undefined,
    });
  };
  let res = await send();
  if (res.status === 401) {
    const refreshed = await refreshTokens(who);
    if (refreshed === 'ok') res = await send();
    else if (refreshed) res = refreshed;
  }
  return res;
}

// ---- the phone or computer somebody signs in on, for the second step
/** One key for each person who signs in in this browser, so two people at one computer don't push each other out. */
const deviceCookie = (email: string) => `atlas_dev_${createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 12)}`;
const KEEP_DEVICE = 60 * 60 * 24 * 40;

/** "Chrome on Android", to recognise it by in a list. */
async function deviceName() {
  const ua = (await headers()).get('user-agent') ?? '';
  const of = (list: [RegExp, string][]) => list.find(([r]) => r.test(ua))?.[1];
  const browser = of([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung browser'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]);
  const on = of([[/Android/, 'Android'], [/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux']]);
  return browser && on ? `${browser} on ${on}` : (browser ?? on ?? 'A phone or computer');
}

/** Signs somebody in at the API and keeps the tokens here. Only what a page may see comes back; the key of the device never does. */
export async function signInAt(path: string, body: Record<string, unknown>): Promise<Response> {
  const jar = await cookies();
  const device = typeof body.email === 'string' ? jar.get(deviceCookie(body.email))?.value : undefined;
  const res = await reachApi(path, { method: 'POST', headers: { ...(await visitor()), 'content-type': 'application/json' }, body: JSON.stringify({ ...body, deviceName: await deviceName(), ...(device && { device }) }) });
  const r = await res.json();
  if (!res.ok) return Response.json(r, { status: res.status });
  if (r.waiting) return Response.json({ waiting: true });
  await saveTokens(r);
  const key = r.device ?? device;
  if (key) jar.set(deviceCookie(r.user.email), key, { ...cookieBase, maxAge: KEEP_DEVICE });
  return Response.json({ waiting: false, user: r.user, tenant: r.tenant });
}
