import type { AuthUser, Paged, Tokens } from './types';

const TOKEN_KEY = 'sadr.auth.tokens';
const USER_KEY = 'sadr.auth.user';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(tokens: Tokens) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event('sadr:unauthorized'));
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
  auth?: boolean;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: { page: number; pageSize: number; total: number; totalPages: number };
  error?: { code?: string; message?: string };
}

let refreshPromise: Promise<Tokens> | null = null;

async function refreshTokens(): Promise<Tokens> {
  const tokens = getTokens();
  if (!tokens?.refreshToken) {
    clearAuth();
    throw new ApiError(401, 'UNAUTHORIZED', 'نشست شما منقضی شده است');
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });
      const payload = (await response.json().catch(() => null)) as Envelope<{ tokens: Tokens }> | null;
      if (!response.ok || !payload?.data?.tokens) {
        clearAuth();
        throw new ApiError(401, 'UNAUTHORIZED', 'نشست شما منقضی شده است؛ دوباره وارد شوید');
      }
      setTokens(payload.data.tokens);
      return payload.data.tokens;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

async function send<T>(path: string, options: RequestOptions, accessToken?: string): Promise<Envelope<T>> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, { method: options.method ?? 'GET', headers, body });
  } catch {
    throw new ApiError(0, 'NETWORK', 'ارتباط با سرور برقرار نشد؛ اتصال خود را بررسی کنید');
  }

  const payload = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? `درخواست با خطا مواجه شد (${response.status})`,
    );
  }
  return payload ?? { success: true, data: undefined as T };
}

async function envelope<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const useAuth = options.auth !== false;
  const token = useAuth ? getTokens()?.accessToken : undefined;

  try {
    return await send<T>(path, options, token);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      useAuth &&
      getTokens()?.refreshToken
    ) {
      const tokens = await refreshTokens();
      return send<T>(path, options, tokens.accessToken);
    }
    throw error;
  }
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await envelope<T>(path, options)).data;
}

export async function apiList<T>(path: string, options: RequestOptions = {}): Promise<Paged<T>> {
  const payload = await envelope<T[]>(path, options);
  const items = payload.data ?? [];
  const meta = payload.meta ?? {
    page: 1,
    pageSize: items.length,
    total: items.length,
    totalPages: 1,
  };
  return { items, ...meta };
}

export function withQuery(path: string, params: Record<string, string | number | boolean | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export interface LoginResult {
  user: AuthUser;
  tokens: Tokens;
}

export async function login(identifier: string, password: string): Promise<LoginResult> {
  const result = await api<LoginResult>('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { identifier, password },
  });
  setTokens(result.tokens);
  setStoredUser(result.user);
  return result;
}

export async function logout() {
  const tokens = getTokens();
  try {
    if (tokens?.refreshToken) {
      await api('/api/auth/logout', {
        method: 'POST',
        auth: false,
        body: { refreshToken: tokens.refreshToken },
      });
    }
  } catch {
    // Local sign-out must succeed even when the server is unreachable.
  }
  clearAuth();
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'خطای ناشناخته‌ای رخ داد';
}
