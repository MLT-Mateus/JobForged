"use client";
import {publicError} from '@/app/lib/api-response';

import { useEffect, useState } from "react";
import type { LoginValues, SignupValues } from "./auth-validation";

type RecoveryFactor = { id: string; name: string };
type RecoveryResult = { linkVerified?: boolean; code?: string; requiresMfa?: boolean; factors?: RecoveryFactor[]; backofficeSecurity?: boolean };
type AuthResult = RecoveryResult & ({ ok: true; requiresConfirmation?: boolean; message?: string; status?: number } | { ok: false; message: string; status?: number });
export type AuthSessionState = {
  authenticated: boolean;
  checking: boolean;
  demo: false;
  email?: string;
  company?: { id: string; name: string } | null;
  role?: string;
  platformAdmin?: boolean;
  fullName?: string;
};

async function postAuth(path: string, body?: unknown): Promise<AuthResult> {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const payload = (await response.json().catch(() => ({}))) as RecoveryResult & { message?: string; requiresConfirmation?: boolean };
    if (!response.ok) return { ok: false, message: publicError(payload.message,"Não foi possível concluir a solicitação. Confira os dados e tente novamente."), status: response.status, linkVerified: payload.linkVerified, code: payload.code };
    return { ok: true, requiresConfirmation: payload.requiresConfirmation, message: payload.message, status: response.status, linkVerified: payload.linkVerified, requiresMfa: payload.requiresMfa, factors: payload.factors, backofficeSecurity: payload.backofficeSecurity };
  } catch {
    return { ok: false, message: "Serviço de autenticação indisponível. Tente novamente em instantes." };
  }
}

export function signInCompany(values: LoginValues) {
  return postAuth("sign-in", { email: values.identifier.trim().toLowerCase(), password: values.password });
}

export function signUpCompany(values: SignupValues) {
  return postAuth("sign-up", {
    responsible: values.responsible,
    company: values.company,
    cnpj: values.cnpj,
    phone: values.phone,
    email: values.email.trim().toLowerCase(),
    password: values.password,
    confirmPassword: values.confirmPassword,
    acceptedTerms: true,
  });
}

export function requestPasswordRecovery(email: string) {
  return postAuth("recover", { email: email.trim().toLowerCase() });
}

export function updateRecoveredPassword(password: string, confirmPassword: string, tokenHash: string, type: string, factorId: string, otp: string) {
  return postAuth("recovery/password", { password, confirmPassword, tokenHash, type, factorId, otp });
}

export async function signOutCompany() {
  return postAuth("sign-out");
}

const initialState: AuthSessionState = { authenticated: false, checking: true, demo: false };

export function useCompanyAuthSession(): AuthSessionState {
  const [state, setState] = useState<AuthSessionState>(initialState);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" });
        const session = response.ok ? (await response.json()) as { email?: string; company?: { id: string; name: string } | null; role?: string; platformAdmin?: boolean; fullName?: string } : null;
        if (!active) return;
        setState({
          authenticated: Boolean(session),
          checking: false,
          demo: false,
          email: session?.email,
          company: session?.company,
          role: session?.role,
          platformAdmin: session?.platformAdmin,
          fullName: session?.fullName,
        });
      } catch {
        if (active) setState({ authenticated: false, checking: false, demo: false });
      }
    };

    void refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    window.addEventListener('jobforged-profile-updated',refresh);
    return () => { active = false; window.removeEventListener('focus',refresh); window.removeEventListener('pageshow',refresh); window.removeEventListener('jobforged-profile-updated',refresh); };
  }, []);

  return state;
}
