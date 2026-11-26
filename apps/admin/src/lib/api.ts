function resolveApiBase(): string {
  if (import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE;
  try {
    const cleanUrl = window.location.href.replace(/#.*$/, '').replace(/\?.*$/, '');
    const dirUrl = cleanUrl.endsWith('/') ? cleanUrl : cleanUrl.replace(/\/[^/]*$/, '/');
    return new URL('api', dirUrl).pathname.replace(/\/$/, '');
  } catch {
    return '/api';
  }
}

export function getAdminToken(): string | null {
  return localStorage.getItem('diulire-admin-token');
}

export function setAdminToken(token: string | null): void {
  if (token) localStorage.setItem('diulire-admin-token', token);
  else localStorage.removeItem('diulire-admin-token');
}

export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${resolveApiBase()}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
  }
  return data as T;
}
