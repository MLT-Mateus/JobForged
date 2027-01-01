import type { NextRequest } from "next/server";

export type SupabaseSessionPayload = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
};

export type SupabaseAuthConfig = { url: string; anonKey: string };

const ACCESS_COOKIE = "jf_auth_access";
const REFRESH_COOKIE = "jf_auth_refresh";
const PASSWORD_RECOVERY_COOKIE = "jf_password_recovery";
const RECOVERY_ACCESS_COOKIE = "jf_recovery_access";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export function getSupabaseConfig(): SupabaseAuthConfig | null {
  const url = process.env.SUPABASE_INTERNAL_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseConfig());
}

export function getCookie(request: Pick<NextRequest, "headers">, name: string) {
  const prefix = `${name}=`;
  const value = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(prefix))?.slice(prefix.length);
  if (!value) return null;
  try { return decodeURIComponent(value); } catch { return null; }
}

export function serializeCookie(name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function setSessionCookies(headers: Headers, session: SupabaseSessionPayload) {
  clearSharedSessionCookie(headers);
  if (session.access_token) headers.append("Set-Cookie", serializeCookie(ACCESS_COOKIE, session.access_token, session.expires_in ?? 3600));
  if (session.refresh_token) headers.append("Set-Cookie", serializeCookie(REFRESH_COOKIE, session.refresh_token, COOKIE_MAX_AGE));
}

export function setPasswordRecoveryCookie(headers: Headers, nonce: string) {
  headers.append("Set-Cookie", serializeCookie(PASSWORD_RECOVERY_COOKIE, nonce, 15 * 60));
}

export function setRecoveryAccessCookie(headers: Headers, token: string) {
  headers.append("Set-Cookie", serializeCookie(RECOVERY_ACCESS_COOKIE, token, 10 * 60));
}

export function getRecoveryAccess(request: Pick<NextRequest, "headers">) {
  const nonce = getCookie(request, PASSWORD_RECOVERY_COOKIE);
  const token = getCookie(request, RECOVERY_ACCESS_COOKIE);
  return nonce && /^[a-f0-9]{64}$/.test(nonce) && token ? { nonce, token } : null;
}

export function clearPasswordRecoveryCookie(headers: Headers) {
  headers.append("Set-Cookie", serializeCookie(PASSWORD_RECOVERY_COOKIE, "", 0));
  headers.append("Set-Cookie", serializeCookie(RECOVERY_ACCESS_COOKIE, "", 0));
}

export function clearNativeSessionCookies(headers: Headers) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
    headers.append("Set-Cookie", `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
  }
}

export async function requestAuth(path: string, body?: unknown, accessToken?: string, method?: "GET" | "POST" | "PUT" | "DELETE") {
  const config = getSupabaseConfig();
  if (!config) return { configured: false as const, response: null, payload: null };
  const response = await fetch(`${config.url}/auth/v1/${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken || config.anonKey}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  return { configured: true as const, response, payload };
}

export async function requestDatabase(path: string, accessToken: string, body?: unknown, method?: "GET" | "POST", signal?:AbortSignal) {
  const config = getSupabaseConfig();
  if (!config) return null;
  return fetch(`${config.url}/rest/v1/${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    cache: "no-store",
    ...(signal?{signal}:{}),
    headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function requireSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") || new URL(request.url).protocol.replace(":", "");
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.origin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}

export const SHARED_SESSION_COOKIE="__Host-jf_shared_session";
export function clearSharedSessionCookie(headers:Headers){headers.append('Set-Cookie',serializeCookie(SHARED_SESSION_COOKIE,'',0))}
export function clearSessionCookies(headers:Headers){clearNativeSessionCookies(headers);clearSharedSessionCookie(headers)}
