// In-memory auth token (never stored in localStorage/sessionStorage for security)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

// Persistent non-sensitive device identifier for Owner multi-device recognition
export function getDeviceKey(): string {
  try {
    const key = 'sg_device_key_v1';
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing = `dev-${crypto.randomUUID()}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return 'dev-ephemeral';
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function resolveApiUrl(url: string): string {
  if (!API_BASE_URL || /^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'SylhetiGotok');
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(resolveApiUrl(url), {
    ...options,
    headers,
    credentials: 'include',
  });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let errMsg = `HTTP ${response.status}`;
    if (contentType.includes('application/json')) {
      const data = await response.json().catch(() => null);
      errMsg = data?.error || errMsg;
    } else {
      errMsg = (await response.text().catch(() => '')) || errMsg;
    }
    throw new Error(errMsg);
  }
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export async function fetchAuthenticatedBlobUrl(url: string): Promise<string> {
  const headers = new Headers({ 'X-Requested-With': 'SylhetiGotok' });
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const response = await fetch(resolveApiUrl(url), { headers, credentials: 'include' });
  if (!response.ok) {
    throw new Error('Unable to load private file');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
