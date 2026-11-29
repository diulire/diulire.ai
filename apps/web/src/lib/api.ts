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

export function resolveAssetUrl(path: string): string {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  const rel = path.replace(/^\/+/, '');
  try {
    const cleanUrl = window.location.href.replace(/#.*$/, '').replace(/\?.*$/, '');
    const dirUrl = cleanUrl.endsWith('/') ? cleanUrl : cleanUrl.replace(/\/[^/]*$/, '/');
    return new URL(rel, dirUrl).pathname;
  } catch {
    return path;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem('diulire-token');
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem('diulire-token', token);
    else localStorage.removeItem('diulire-token');
  } catch {
    // ignore
  }
}

export async function apiFetch<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = 15_000, ...fetchInit } = init;
  const token = getStoredToken();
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
      throw new Error('请求超时，请确认后端服务正常运行且网络畅通后重试');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const m = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  return `${m[2]}-${m[3]}`;
}

export function formatCnDate(dateStr: string): string {
  if (!dateStr) return '';
  const m = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  return `${Number(m[2])} 月 ${Number(m[3])} 日`;
}
