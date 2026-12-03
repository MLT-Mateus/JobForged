import type { NextRequest } from "next/server";
import { passwordRules } from "@/app/components/auth/auth-validation";
import { clearSessionCookies, getCookie, requireSameOrigin, requestAuth } from "../../_server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!requireSameOrigin(request)) return Response.json({ message: "Origem da solicitação inválida." }, { status: 403 });
  const body = await request.json().catch(() => null) as { password?: unknown; confirmPassword?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";
  if (password.length > 72 || Object.values(passwordRules(password)).some((valid) => !valid)) {
    return Response.json({ message: "A senha precisa ter ao menos 8 caracteres, maiúscula, minúscula, número e símbolo." }, { status: 400 });
  }
  if (password !== confirmPassword) return Response.json({ message: "As senhas não coincidem." }, { status: 400 });
  const accessToken = getCookie(request, "jf_auth_access");
  if (!accessToken) return Response.json({ message: "A sessão de recuperação expirou. Solicite um novo link." }, { status: 401 });

  try {
    const result = await requestAuth("user", { password }, accessToken, "PUT");
    if (!result.configured) return Response.json({ message: "A autenticação ainda não está configurada neste ambiente." }, { status: 503 });
    if (!result.response?.ok) {
      const headers = new Headers({ "Cache-Control": "no-store" });
      if (result.response?.status === 401 || result.response?.status === 403) clearSessionCookies(headers);
      return Response.json({ message: result.response?.status === 401 || result.response?.status === 403
        ? "A sessão de recuperação expirou. Solicite um novo link."
        : "Não foi possível atualizar a senha. Solicite um novo link de recuperação." }, { status: result.response?.status === 401 || result.response?.status === 403 ? 401 : 400, headers });
    }

    const headers = new Headers({ "Cache-Control": "no-store" });
    try { await requestAuth("logout?scope=global", {}, accessToken); } catch { /* Password update already succeeded. */ }
    clearSessionCookies(headers);
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ message: "Serviço de autenticação indisponível. Tente novamente." }, { status: 503, headers: new Headers({ "Cache-Control": "no-store" }) });
  }
}
