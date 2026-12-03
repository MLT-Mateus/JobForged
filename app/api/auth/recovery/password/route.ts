import type { NextRequest } from "next/server";
import { passwordRules } from "@/app/components/auth/auth-validation";
import { clearSessionCookies, getCookie, requireSameOrigin, requestAuth } from "../../_server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!requireSameOrigin(request)) return Response.json({ message: "Origem da solicitação inválida." }, { status: 403 });
  const body = await request.json().catch(() => null) as { password?: unknown; confirmPassword?: unknown; tokenHash?: unknown; type?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";
  const tokenHash = typeof body?.tokenHash === "string" ? body.tokenHash.trim() : "";
  const recoveryType = body?.type === "invite" ? "invite" : "recovery";
  if (password.length > 72 || Object.values(passwordRules(password)).some((valid) => !valid)) {
    return Response.json({ message: "A senha precisa ter ao menos 8 caracteres, maiúscula, minúscula, número e símbolo." }, { status: 400 });
  }
  if (password !== confirmPassword) return Response.json({ message: "As senhas não coincidem." }, { status: 400 });
  const accessToken = getCookie(request, "jf_auth_access");
  const refreshToken = getCookie(request, "jf_auth_refresh");
  if (!accessToken && !refreshToken && (tokenHash.length < 16 || tokenHash.length > 512 || /\s/.test(tokenHash))) {
    return Response.json({ message: "A sessão de recuperação expirou. Solicite um novo link." }, { status: 401 });
  }

  try {
    let currentAccessToken = accessToken || "";
    if (!currentAccessToken && !refreshToken) {
      const verified = await requestAuth("verify", { type: recoveryType, token_hash: tokenHash });
      const session = verified.payload as { access_token?: string };
      if (verified.response?.ok && session.access_token) currentAccessToken = session.access_token;
      else return Response.json({ message: "Este link de recuperação é inválido ou expirou. Solicite outro." }, { status: 401 });
    }
    let result = currentAccessToken
      ? await requestAuth("user", { password }, currentAccessToken, "PUT")
      : { configured: true as const, response: null, payload: null };

    // Recovery links can be used after the short-lived access token expires.
    // Renew once with the HttpOnly refresh token before asking the user to restart.
    if ((!result.response || result.response.status === 401 || result.response.status === 403) && refreshToken) {
      const refreshed = await requestAuth("token?grant_type=refresh_token", { refresh_token: refreshToken });
      const session = refreshed.payload as { access_token?: string; refresh_token?: string; expires_in?: number };
      if (refreshed.response?.ok && session.access_token) {
        currentAccessToken = session.access_token;
        result = await requestAuth("user", { password }, currentAccessToken, "PUT");
        if (result.response?.ok) {
          const headers = new Headers({ "Cache-Control": "no-store" });
          try { await requestAuth("logout?scope=global", {}, currentAccessToken); } catch { /* Password update already succeeded. */ }
          clearSessionCookies(headers);
          return Response.json({ ok: true }, { headers });
        }
      }
    }
    if (!result.configured) return Response.json({ message: "A autenticação ainda não está configurada neste ambiente." }, { status: 503 });
    if (!result.response?.ok) {
      const headers = new Headers({ "Cache-Control": "no-store" });
      if (result.response?.status === 401 || result.response?.status === 403) clearSessionCookies(headers);
      return Response.json({ message: result.response?.status === 401 || result.response?.status === 403
        ? "A sessão de recuperação expirou. Solicite um novo link."
        : "Não foi possível atualizar a senha. Solicite um novo link de recuperação." }, { status: result.response?.status === 401 || result.response?.status === 403 ? 401 : 400, headers });
    }

    const headers = new Headers({ "Cache-Control": "no-store" });
    try { await requestAuth("logout?scope=global", {}, currentAccessToken); } catch { /* Password update already succeeded. */ }
    clearSessionCookies(headers);
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ message: "Serviço de autenticação indisponível. Tente novamente." }, { status: 503, headers: new Headers({ "Cache-Control": "no-store" }) });
  }
}
