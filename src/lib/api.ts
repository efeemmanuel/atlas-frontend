/** Browser-side calls. They go to this app's /api/..., which adds the token. */

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    // The API sends { code, message }; validation errors send message as a list.
    const msg = Array.isArray(data?.message) ? data.message[0] : data?.message;
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/session')) window.location.href = '/login';
    throw new ApiError(res.status, data?.code ?? 'ERROR', msg ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}
