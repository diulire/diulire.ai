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

export async function adminFetch<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = path.includes('/pipeline/run') ? 150_000 : 15_000, ...fetchInit } = init;
  const token = getAdminToken();
  const headers = new Headers(fetchInit.headers);
  if (!headers.has('Content-Type') && fetchInit.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  if (fetchInit.signal) {
    fetchInit.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  try {
    const res = await fetch(`${resolveApiBase()}${path}`, { ...fetchInit, headers, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
    }
    return data as T;
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new Error('请求超时，请确认后端服务正常运行后重试');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
