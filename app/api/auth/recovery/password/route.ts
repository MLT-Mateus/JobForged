import {readBrowserSession,sharedKey} from '../../shared-session';
import type { NextRequest } from "next/server";
import { passwordRules } from "@/app/components/auth/auth-validation";
import {
  clearPasswordRecoveryCookie, clearSessionCookies, getRecoveryAccess, requireSameOrigin,
  requestAuth, requestDatabase, setPasswordRecoveryCookie, setRecoveryAccessCookie,
  type SupabaseSessionPayload,
} from "../../_server";

export const runtime = "nodejs";

const invalidLink = "Este link de recuperação é inválido, expirou ou já foi usado. Solicite outro.";
const unavailable = "A recuperação está temporariamente indisponível. Tente novamente em instantes.";
const tooManyAttempts = "Muitas tentativas. Aguarde antes de tentar novamente.";
const factorIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  let linkVerified = false;
  let pendingRecovery: { token: string; nonce: string } | null = null;
  function preserveRecovery() {
    if (!pendingRecovery) return;
    setRecoveryAccessCookie(headers, pendingRecovery.token);
    setPasswordRecoveryCookie(headers, pendingRecovery.nonce);
  }
  function reply(status: number, message: string, code?: string) {
    if (!code || code === "invalid_code") preserveRecovery();
    return Response.json({ message, code, linkVerified }, { status, headers });
  }

  if (!requireSameOrigin(request)) return reply(403, "Origem da solicitação inválida.");
  const body = await request.json().catch(() => null) as {
    password?: unknown; confirmPassword?: unknown; tokenHash?: unknown; type?: unknown; factorId?: unknown; otp?: unknown;
  } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!Object.values(passwordRules(password)).every(Boolean)) {
    return reply(400, "Use ao menos 8 caracteres, com maiúscula, minúscula, número e símbolo, até 72 bytes.");
  }
  if (password !== body?.confirmPassword) return reply(400, "As senhas não coincidem.");

  const tokenHash = typeof body?.tokenHash === "string" ? body.tokenHash.trim() : "";
  let recovery = getRecoveryAccess(request);
  try {
    // A fresh link always identifies the intended account, even in a signed-in browser.
    if (tokenHash) {
      const type = body?.type;
      if ((type !== "recovery" && type !== "invite") || !/^\S{16,512}$/.test(tokenHash)) {
        return reply(401, invalidLink, "invalid_link");
      }
      const verified = await requestAuth("verify", { type, token_hash: tokenHash });
      const session = verified.payload as SupabaseSessionPayload | null;
      if (!verified.response?.ok || !session?.access_token) {
        if (verified.response?.status === 429) return reply(429, tooManyAttempts);
        if (verified.payload?.error_code === "otp_expired") return reply(401, invalidLink, "invalid_link");
        if (verified.payload?.error_code === "user_banned") return reply(403, "A recuperação desta conta está bloqueada.", "recovery_blocked");
        return reply(503, unavailable);
      }

      const intent = await requestDatabase("rpc/begin_password_recovery", session.access_token, { purpose: type });
      const nonce: unknown = intent?.ok ? await intent.json() : null;
      if (typeof nonce !== "string" || !/^[0-9a-f]{64}$/.test(nonce)) {
        if (intent?.status === 403) return reply(403, "O acesso a esta conta não pode ser recuperado por este link.", "recovery_blocked");
        return reply(503, "Não foi possível iniciar a recuperação. Solicite um novo link.", "restart_recovery");
      }
      recovery = { token: session.access_token, nonce };
      pendingRecovery = recovery;
    }
    if (!recovery) return reply(401, invalidLink, "invalid_link");
    linkVerified = true;

    let accessToken = recovery.token;
    const account = await requestAuth("user", undefined, accessToken);
    if (!account.response?.ok) {
      if (account.response?.status === 401 || account.response?.status === 403) {
        clearPasswordRecoveryCookie(headers);
        return reply(401, invalidLink, "invalid_link");
      }
      return reply(503, unavailable);
    }

    const existingKey=sharedKey(request);
    const existingOwner=existingKey?(await readBrowserSession(request,existingKey))?.userId:null;
    const admin = await requestDatabase("rpc/is_platform_admin", accessToken, {});
    if (!admin?.ok) return reply(503, unavailable);
    const role: unknown = await admin.json();
    if (typeof role !== "boolean") return reply(503, unavailable);
    const backofficeRecovery = role && body?.type !== "invite";
    if (backofficeRecovery && !tokenHash) {
      clearPasswordRecoveryCookie(headers);
      return reply(401, "Solicite um novo link para redefinir a senha do BackOffice.", "restart_recovery");
    }

    const factors = Array.isArray(account.payload?.factors)
      ? (account.payload.factors as Array<{ id: string; friendly_name?: string; status: string; factor_type: string }>)
        .filter(factor => factor.status === "verified" && factor.factor_type === "totp" && factorIdPattern.test(factor.id))
        .map((factor, index) => ({ id: factor.id, name: factor.friendly_name || `Autenticador ${index + 1}` }))
      : [];
    if (!backofficeRecovery && factors.length) {
      const selected = factors.find(factor => factor.id === body?.factorId);
      const otp = typeof body?.otp === "string" ? body.otp : "";
      if (!selected || !/^\d{6}$/.test(otp)) {
        preserveRecovery();
        return Response.json({ requiresMfa: true, factors, linkVerified }, { status: 202, headers });
      }
      const challenge = await requestAuth(`factors/${selected.id}/challenge`, {}, accessToken);
      const challengeId = challenge.payload?.id;
      if (challenge.response?.status === 429) return reply(429, tooManyAttempts);
      if (!challenge.response?.ok || typeof challengeId !== "string") return reply(503, unavailable);
      const verified = await requestAuth(`factors/${selected.id}/verify`, { challenge_id: challengeId, code: otp }, accessToken);
      const session = verified.payload as SupabaseSessionPayload | null;
      if (!verified.response?.ok || !session?.access_token) {
        if (verified.response?.status === 429) return reply(429, tooManyAttempts);
        if (verified.payload?.error_code === "mfa_verification_failed") {
          return reply(422, "O código não confere. Use o código atual do autenticador e tente novamente.", "invalid_code");
        }
        return reply(503, unavailable);
      }
      accessToken = session.access_token;
      pendingRecovery = { token: accessToken, nonce: recovery.nonce };
    }

    if (!backofficeRecovery) {
      const consumed = await requestDatabase("rpc/consume_password_recovery", accessToken, { nonce: recovery.nonce });
      if (!consumed?.ok) return reply(503, unavailable);
      if (await consumed.json() !== true) return reply(401, invalidLink, "invalid_link");
    }
    pendingRecovery = null;
    clearPasswordRecoveryCookie(headers);

    const updated = await (backofficeRecovery
      ? requestAuth("jbfd-password-recovery", { password, nonce: recovery.nonce }, accessToken, "PUT")
      : requestAuth("user", { password }, accessToken, "PUT")).catch(() => null);
    if (!updated?.response?.ok) {
      if (updated?.payload?.error_code === "same_password") {
        return reply(422, "Essa já é a senha atual. Entre com ela ou solicite outro link para escolher uma senha diferente.", "restart_recovery");
      }
      if (updated?.response?.status === 401 || updated?.response?.status === 403) {
        return reply(403, "A política de segurança da conta bloqueou a alteração. Procure o suporte da JobForged.", "recovery_blocked");
      }
      return reply(503, "Não foi possível confirmar a alteração. Tente entrar com a nova senha ou solicite outro link.", "restart_recovery");
    }

    if (!backofficeRecovery) await requestAuth("logout?scope=global", {}, accessToken).catch(() => null);
    // Never erase a different person's active browser session during mailbox recovery.
    // Legacy native cookies are checked and cleaned by the ordinary session endpoint.
    if(existingOwner&&existingOwner===account.payload?.id)clearSessionCookies(headers);
    return Response.json(backofficeRecovery ? { ok: true, backofficeSecurity: true } : { ok: true }, { headers });
  } catch {
    return reply(503, unavailable);
  }
}
