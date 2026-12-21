export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type Role = "client" | "owner" | "admin";
export type User = { id: number; full_name: string; phone: string; role: Role; created_at: string };
type AuthResponse = { user: User; accessToken: string; refreshToken: string };

// shortcut: tokens in localStorage are readable by any XSS; move refresh token to an httpOnly cookie if that risk matters.
const ACCESS = "navbat.accessToken";
const REFRESH = "navbat.refreshToken";

export class ApiError extends Error {
  constructor(public status: number, message: string, public errors?: Record<string, string>) {
    super(message);
  }
}

function saveTokens({ accessToken, refreshToken }: AuthResponse) {
  localStorage.setItem(ACCESS, accessToken);
  localStorage.setItem(REFRESH, refreshToken);
}

export function logout() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const res = await fetch(API_URL + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error || `HTTP ${res.status}`, body.errors);
  return body as T;
}

const post = <T>(path: string, data: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(data) });

export async function login(phone: string, password: string) {
  const data = await post<AuthResponse>("/api/auth/login", { phone, password });
  saveTokens(data);
  return data.user;
}

export async function register(input: { full_name: string; phone: string; password: string; role: Role }) {
  const data = await post<AuthResponse>("/api/auth/register", input);
  saveTokens(data);
  return data.user;
}

/** Authenticated request; on 401 tries the refresh token once, then logs out. */
export async function authFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await request<T>(path, init, localStorage.getItem(ACCESS));
  } catch (err) {
    const refreshToken = localStorage.getItem(REFRESH);
    if (!(err instanceof ApiError) || err.status !== 401 || !refreshToken) throw err;
    try {
      saveTokens(await post<AuthResponse>("/api/auth/refresh", { refreshToken }));
    } catch {
      logout();
      throw err;
    }
    return request<T>(path, init, localStorage.getItem(ACCESS));
  }
}

export const getMe = () => authFetch<{ user: User }>("/api/auth/me").then((r) => r.user);
