"use client";
import {announceCredentialChange} from './session-lifecycle';
import {brandedRecoveryPath} from '@/app/lib/recovery-links';
import {useCandidateBrand} from "../personalization/CandidateBrand";
import {AuthShell} from './AuthShell';

import Link from "next/link";
import { safeReturnPath } from "@/app/components/system/safe-return";
import { useRouter } from "next/navigation";
import { useEffect,useState, type FormEvent } from "react";
import { ArrowLeft, Building2, Check, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { ActionButton, AppToast, CheckboxField, SelectField, TextField, createToastNotice, showAppToast, type ToastNotice } from "@/app/components/ui";
import { maskCnpj, maskPhone, normalizeText, passwordRules, validateLogin, validateSignup, type LoginValues, type SignupValues } from "./auth-validation";
import { requestPasswordRecovery, signInCompany, signUpCompany, updateRecoveredPassword } from "./auth-service";
import { focusFirstInvalid } from "./focus-first-invalid";
import "./auth.css";

type FieldErrors<T> = Partial<Record<keyof T, string>>;


function LoadingLabel({ loading, idle }: { loading: boolean; idle: string }) {
  return loading ? <><span className="auth-spinner" />Processando...</> : idle;
}

export function LoginClient({emailChanged=false}:{emailChanged?:boolean}={}) {
  const router = useRouter();
  const [values, setValues] = useState<LoginValues>({ identifier: "", password: "" });
  const [authMode, setAuthMode] = useState<"login" | "recovery">("login");
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<LoginValues>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  useEffect(()=>{
    if(emailChanged)return;let active=true;const controller=new AbortController();
    void fetch('/api/auth/session',{credentials:'same-origin',cache:'no-store',signal:controller.signal}).then(async response=>response.ok?response.json() as Promise<{authenticated?:boolean;platformAdmin?:boolean;role?:string}>:null).then(session=>{if(active&&session?.authenticated)router.replace(safeReturnPath(new URLSearchParams(window.location.search).get('next'))??(session.platformAdmin?'/backoffice':session.role==='candidate'?'/candidato':'/app/home'))}).catch(()=>{});
    return()=>{active=false;controller.abort()};
  },[emailChanged,router]);

  async function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const email = values.identifier.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      focusFirstInvalid(event.currentTarget, ["email"]);
      setNotice(createToastNotice({ kind: "danger", title: "Confira o e-mail", text: "Informe um endereço de e-mail válido." }));
      return;
    }
    setRecoveryLoading(true);
    try {
      const result = await requestPasswordRecovery(email);
      if (!result.ok) {
        setNotice(createToastNotice({ kind: "danger", title: "Não foi possível solicitar", text: result.message }));
        return;
      }
      setRecoverySent(true);
    } finally {
      setRecoveryLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const next = validateLogin(values);
    setErrors(next);
    if (Object.keys(next).length) {
      focusFirstInvalid(event.currentTarget, [next.identifier && "email", next.password && "password"].filter(Boolean) as string[]);
      setNotice(createToastNotice({ kind: "danger", title: "Revise os campos", text: next.identifier ?? next.password ?? "Confira os dados." }));
      return;
    }

    setLoading(true);
    try {
      const result = await signInCompany(values);
      if (!result.ok) {
        setNotice(createToastNotice({ kind: "danger", title: "Não foi possível entrar", text: result.message }));
        return;
      }
      setValues(current => ({ ...current, password: "" }));
      const session = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" }).then(response => response.ok ? response.json() : null).catch(() => null) as { platformAdmin?: boolean;role?:string;originSlug?:string } | null;
      showAppToast({kind:"success",title:"Acesso confirmado",text:"Você entrou na sua conta com segurança."});
      router.replace(safeReturnPath(new URLSearchParams(window.location.search).get("next")) ?? (session?.platformAdmin ? "/backoffice" : session?.role==="candidate"?"/"+session.originSlug:"/app/home"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell compact>
      <div className="auth-heading">
        <p className="auth-eyebrow">{authMode === "login" ? "Bem-vindo de volta" : "Recuperação de acesso"}</p>
        <h1>{authMode === "login" ? "Acesse sua conta" : recoverySent ? "Confira seu e-mail" : "Esqueceu sua senha?"}</h1>
        <p>{authMode === "login"
          ? (emailChanged ? 'E-mail de acesso alterado. Entre com o novo endereço e sua senha atual.' : 'Entre com o e-mail e a senha da sua conta empresarial.')
          : recoverySent
            ? "Se houver uma conta associada a esse endereço, enviaremos as instruções para redefinir a senha."
            : "Informe o e-mail da sua conta empresarial para receber um link seguro de recuperação."}</p>
      </div>
      {authMode === "login" && <form className="auth-form" noValidate onSubmit={submit}>
        <TextField
          name="email"
          type="email"
          placeholder="nome@empresa.com"
          label="E-mail"
          icon={Mail}
          value={values.identifier}
          maxLength={254}
          autoComplete="username"
          onChange={event => {
            setValues(current => ({ ...current, identifier: event.target.value.slice(0, 254) }));
            setErrors(current => ({ ...current, identifier: undefined }));
          }}
          error={errors.identifier}
        />
        <TextField
          name="password"
          placeholder="Digite sua senha"
          label="Senha"
          icon={LockKeyhole}
          type="password"
          value={values.password}
          autoComplete="current-password"
          onChange={event => {
            setValues(current => ({ ...current, password: event.target.value }));
            setErrors(current => ({ ...current, password: undefined }));
          }}
          error={errors.password}
        />
        <button type="button" className="auth-link-button auth-recovery" onClick={() => { setRecoverySent(false); setAuthMode("recovery"); }}>Esqueci minha senha</button>
        <ActionButton type="submit" disabled={loading} className="auth-submit">
          <LoadingLabel loading={loading} idle="Entrar" />
        </ActionButton>
      </form>}
      {authMode === "recovery" && !recoverySent && <form className="auth-form" noValidate onSubmit={submitRecovery}>
        <TextField
          name="email"
          type="email"
          label="E-mail da conta"
          placeholder="nome@empresa.com"
          icon={Mail}
          autoComplete="email"
          maxLength={254}
          value={values.identifier}
          onChange={event => setValues(current => ({ ...current, identifier: event.target.value.slice(0, 254) }))}
        />
        <div className="auth-security-note"><LockKeyhole />Por segurança, a página sempre confirma a solicitação sem revelar se o e-mail está cadastrado.</div>
        <ActionButton type="submit" disabled={recoveryLoading} className="auth-submit"><LoadingLabel loading={recoveryLoading} idle="Enviar link de recuperação" /></ActionButton>
      </form>}
      {authMode === "recovery" && recoverySent && <button type="button" className="auth-link-button" onClick={() => setRecoverySent(false)}>Usar outro e-mail ou solicitar outro link</button>}
      {authMode === "recovery" && <button type="button" className="auth-back" onClick={() => setAuthMode("login")}><ArrowLeft />Voltar ao login</button>}
      {authMode === "login" && <div className="auth-switch">
        <span>Sua empresa ainda não possui conta?</span>
        <Link href="/cadastro">Cadastrar empresa grátis</Link>
      </div>}
      {authMode === "login" && <Link className="auth-back" href="/"><ArrowLeft />Voltar ao início</Link>}
      {notice && <AppToast notice={notice} onClose={() => setNotice(null)} />}
    </AuthShell>
  );
}

const emptySignup: SignupValues = {
  responsible: "",
  company: "",
  cnpj: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export function SignupClient() {
  const router = useRouter();
  const [values, setValues] = useState(emptySignup);
  const [errors, setErrors] = useState<FieldErrors<SignupValues>>({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);
  const [requiresConfirmation, setRequiresConfirmation] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const rules = passwordRules(values.password);

  function update<K extends keyof SignupValues>(key: K, value: SignupValues[K]) {
    setValues(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const next = validateSignup(values);
    setErrors(next);
    if (Object.keys(next).length || !acceptedTerms) {
      const order: Array<[keyof SignupValues, string]> = [["responsible", "responsible"], ["company", "company"], ["cnpj", "cnpj"], ["phone", "phone"], ["email", "email"], ["password", "new-password"], ["confirmPassword", "confirm-password"]];
      const invalidFields = order.filter(([key]) => next[key]).map(([, name]) => name);
      if (!acceptedTerms) invalidFields.push("terms");
      focusFirstInvalid(event.currentTarget, invalidFields);
      setNotice(createToastNotice({
        kind: "danger",
        title: "Revise os dados cadastrais",
        text: invalidFields[0] === "terms" ? "Aceite os termos para criar a conta." : "Corrija os campos destacados antes de continuar.",
      }));
      return;
    }

    setLoading(true);
    try {
      const result = await signUpCompany(values);
      if (!result.ok) {
        setNotice(createToastNotice({ kind: "danger", title: "Cadastro não concluído", text: result.message }));
        return;
      }
      setRequiresConfirmation(Boolean(result.requiresConfirmation));
      setCreated(true);
      if(!result.requiresConfirmation)showAppToast({kind:result.requiresConfirmation?"info":"success",title:result.requiresConfirmation?"Cadastro recebido":"Conta criada",text:result.requiresConfirmation?"Se o cadastro puder ser concluído, você receberá as instruções para confirmar seu e-mail.":"Seu acesso está ativo. Abrindo o painel da empresa."});
      if (!result.requiresConfirmation) router.replace("/app/home");
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <AuthShell centered>
        <div className="auth-confirmation">
          <span><Check /></span>
          <p className="auth-eyebrow">Conta empresarial</p>
          <h1>{requiresConfirmation ? "Confirme seu e-mail" : "Conta Freemium criada"}</h1>
          <p>
            {requiresConfirmation
              ? `Se o cadastro puder ser concluído, você receberá as instruções em ${values.email}. Depois de confirmar, entre com seu e-mail e senha.`
              : "Seu acesso inicial está ativo. Você será direcionado ao painel empresarial."}
          </p>
          <div className="auth-selected-plan">
            <span><b>Plano Freemium</b><small>Sem pagamento nesta etapa</small></span>
            <strong>R$ 0<small>/mês</small></strong>
          </div>
          {requiresConfirmation && <Link className="jf-action jf-action--primary" href="/login">Ir para login</Link>}
        </div>
        {notice && <AppToast notice={notice} onClose={() => setNotice(null)} />}
      </AuthShell>
    );
  }

  return (
    <AuthShell centered>
      <div className="auth-stepper" aria-label="Progresso do cadastro">
        <div className="is-active"><i>1</i><span>Dados cadastrais</span></div>
        <b />
        <div className="is-active"><i>2</i><span>Acesso Freemium</span></div>
      </div>
      <div className="auth-heading">
        <p className="auth-eyebrow">Adesão empresarial gratuita</p>
        <h1>Cadastre sua empresa</h1>
        <p>Crie o acesso do responsável e comece sem cobrança ou dados de pagamento.</p>
      </div>
      <form className="auth-form auth-form--signup" noValidate onSubmit={submit}><fieldset className="auth-form-group"><legend>Empresa e responsável</legend>
        <TextField
          name="responsible"
          label="Nome do responsável"
          placeholder="Seu nome completo"
          icon={UserRound}
          autoComplete="name"
          maxLength={120}
          value={values.responsible}
          onChange={event => update("responsible", normalizeText(event.target.value).slice(0, 120))}
          error={errors.responsible}
        />
        <TextField
          name="company"
          label="Nome da empresa"
          placeholder="Razão social ou nome de uso"
          icon={Building2}
          autoComplete="organization"
          maxLength={160}
          value={values.company}
          onChange={event => update("company", normalizeText(event.target.value).slice(0, 160))}
          error={errors.company}
        />
        <div className="auth-field-row">
          <TextField
            name="cnpj"
            label="CNPJ"
            placeholder="00.000.000/0000-00"
            inputMode="numeric"
            autoComplete="off"
            maxLength={18}
            value={values.cnpj}
            onChange={event => update("cnpj", maskCnpj(event.target.value))}
            error={errors.cnpj}
          />
          <TextField
            name="phone"
            label="Telefone com DDD"
            placeholder="(00) 00000-0000"
            icon={Phone}
            inputMode="tel"
            autoComplete="tel"
            maxLength={16}
            value={values.phone}
            onChange={event => update("phone", maskPhone(event.target.value))}
            error={errors.phone}
          />
        </div>
</fieldset><fieldset className="auth-form-group"><legend>Acesso</legend>
        <TextField
          name="email"
          type="email"
          label="E-mail de acesso"
          placeholder="nome@empresa.com"
          icon={Mail}
          autoComplete="email"
          maxLength={254}
          value={values.email}
          onChange={event => update("email", event.target.value.slice(0, 254))}
          error={errors.email}
        />
        <TextField
          name="new-password"
          label="Crie uma senha"
          placeholder="Mínimo de 8 caracteres"
          icon={LockKeyhole}
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={event => update("password", event.target.value)}
          error={errors.password}
        />
        <ul className="auth-password-requirements" aria-label="Requisitos da senha">
          {[
            [rules.length, "8 caracteres"],
            [rules.upper && rules.lower, "Maiúscula e minúscula"],
            [rules.number, "Um número"],
            [rules.special, "Um símbolo (!@#...)"],
          ].map(([valid, label]) => (
            <li className={valid ? "is-valid" : ""} key={String(label)}>
              <Check aria-hidden="true" />{label}
            </li>
          ))}
        </ul>
        <TextField
          name="confirm-password"
          label="Confirme a senha"
          placeholder="Digite a senha novamente"
          icon={LockKeyhole}
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={event => update("confirmPassword", event.target.value)}
          error={errors.confirmPassword}
        />
        </fieldset><fieldset className="auth-form-group"><legend>Confirmação</legend><div className="auth-selected-plan">
          <span><b>Plano Freemium</b><small>Acesso inicial · sem cobrança</small></span>
          <strong>R$ 0<small>/mês</small></strong>
        </div>
        <div className="auth-consent">
          <CheckboxField
            name="terms"
            label={<>Li e aceito os <Link href="/termos-servico" target="_blank">Termos de Serviço</Link> e a <Link href="/politicas-privacidade" target="_blank">Política de Privacidade</Link>.</>}
            checked={acceptedTerms}
            onChange={event => setAcceptedTerms(event.target.checked)}
          />
        </div>
        </fieldset><ActionButton type="submit" disabled={loading} className="auth-submit">
          <LoadingLabel loading={loading} idle="Criar conta grátis" />
        </ActionButton>
      </form>
      <div className="auth-switch"><span>Sua empresa já possui conta?</span><Link href="/login">Entrar</Link></div>
      <Link className="auth-back" href="/"><ArrowLeft />Voltar ao início</Link>
      {notice && <AppToast notice={notice} onClose={() => setNotice(null)} />}
    </AuthShell>
  );
}

export function PasswordRecoveryClient({ reset = false, initialTokenHash = "", recoveryType = "", canResume = false, resumePath="/redefinir-senha", centralLoginUrl="/login?next=%2Fbackoffice%2Fseguranca" }: { reset?: boolean; initialTokenHash?: string; recoveryType?: string; canResume?: boolean;resumePath?:string;centralLoginUrl?:string }) {
  const candidateBrand=useCandidateBrand();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState<"ready" | "done" | "invalid">(initialTokenHash || canResume ? "ready" : "invalid");
  const [recoveryError, setRecoveryError] = useState("Este link é inválido, expirou ou já foi usado. Solicite uma nova recuperação para continuar.");
  const [tokenHash, setTokenHash] = useState(initialTokenHash);
  const [backofficeSecurity, setBackofficeSecurity] = useState(false);
  const [factors, setFactors] = useState<Array<{id: string; name: string}>>([]);
  const [factorId, setFactorId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const rules = passwordRules(password);

  async function sendRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      focusFirstInvalid(event.currentTarget, ["email"]);
      setNotice(createToastNotice({ kind: "danger", title: "Confira o e-mail", text: "Informe um endereço de e-mail válido." }));
      return;
    }
    setLoading(true);
    try {
      const result = await requestPasswordRecovery(email,{slug:candidateBrand?.slug,portalOrigin:candidateBrand?new URL(candidateBrand.home,window.location.origin).origin:undefined});
      if (!result.ok) {
        setNotice(createToastNotice({ kind: "danger", title: "Não foi possível solicitar", text: result.message }));
        return;
      }
      setRequestSent(true);

    } finally {
      setLoading(false);
    }
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    if (loading) return;
    setNotice(null);
    if (Object.values(rules).some((valid) => !valid)) {
      setPasswordError(!rules.maxBytes?"Esta senha é longa demais para o serviço de acesso. Tente uma frase mais curta.":"Use ao menos 8 caracteres, com maiúscula, minúscula, número e símbolo.");
      setConfirmPasswordError("");
      setNotice(createToastNotice({kind:"danger",title:"Revise a nova senha",text:!rules.maxBytes?"Esta senha é longa demais para o serviço de acesso. Tente uma frase mais curta.":"Use ao menos 8 caracteres, com maiúscula, minúscula, número e símbolo."}));
      focusFirstInvalid(form, ["new-password"]);
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("");
      setConfirmPasswordError("As senhas não coincidem.");
      setNotice(createToastNotice({kind:"danger",title:"Confira a confirmação",text:"As senhas não coincidem. Digite a mesma senha nos dois campos."}));
      focusFirstInvalid(form, ["confirm-password"]);
      return;
    }
    setPasswordError("");
    setConfirmPasswordError("");
    if (factors.length && otp.length !== 6) {
      setOtpError("Digite os seis dígitos do aplicativo autenticador.");
      focusFirstInvalid(form, ["recovery-otp"]);
      return;
    }
    setOtpError("");
    setLoading(true);
    try {
      const result = await updateRecoveredPassword(password, confirmPassword, tokenHash, recoveryType, factorId, otp);
      if (result.linkVerified || (result.ok && !result.requiresMfa)) {
        setTokenHash("");
        window.history.replaceState(null, "", resumePath);
      }
      if (!result.ok) {
        if (["invalid_link", "restart_recovery", "recovery_blocked"].includes(result.code ?? "")) {
          setRecoveryStatus("invalid");
          setRecoveryError(result.message);
          setTokenHash("");
          setPassword("");
          setConfirmPassword("");
          window.history.replaceState(null, "", resumePath);
        }
        if (result.code === "invalid_code") {
          setOtp("");
          setOtpError(result.message);
          focusFirstInvalid(form, ["recovery-otp"]);
        } else if (!["invalid_link", "restart_recovery", "recovery_blocked"].includes(result.code ?? "")) {
          setNotice(createToastNotice({ kind: "danger", title: "Não foi possível atualizar", text: result.message }));
        }
        return;
      }
      if (result.requiresMfa && result.factors?.length) {
        setFactors(result.factors);
        setFactorId(result.factors[0].id);
        setOtp("");
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setBackofficeSecurity(result.backofficeSecurity === true);
      setRecoveryStatus("done");
      void announceCredentialChange();
      setNotice(createToastNotice({ kind: "success", title: "Senha atualizada", text: "Sua senha foi redefinida. Entre novamente com a nova senha." }));

    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell compact>
      <div className="auth-heading">
        <p className="auth-eyebrow">Recuperação de acesso</p>
        <h1>{reset ? "Defina uma nova senha" : requestSent ? "Confira seu e-mail" : "Esqueceu sua senha?"}</h1>
        <p>{reset
          ? "Use o link de recuperação enviado para seu e-mail e crie uma nova senha segura."
          : requestSent
            ? "Se houver uma conta associada a esse endereço, enviaremos as instruções para redefinir a senha."
            : "Informe o e-mail da sua conta JobForged para receber um link de recuperação."}</p>
      </div>
      {!reset && !requestSent && <form className="auth-form" noValidate onSubmit={sendRecovery}>
        <TextField
          name="email"
          type="email"
          label="E-mail da conta"
          placeholder="Digite seu e-mail..."
          icon={Mail}
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={event => setEmail(event.target.value.slice(0, 254))}
        />
        <div className="auth-security-note"><LockKeyhole />Por segurança, a página sempre confirma a solicitação sem revelar se o e-mail está cadastrado.</div>
        <ActionButton type="submit" disabled={loading} className="auth-submit">
          <LoadingLabel loading={loading} idle="Enviar link de recuperação" />
        </ActionButton>
      </form>}
      {!reset && requestSent && <button type="button" className="auth-link-button" onClick={() => setRequestSent(false)}>Usar outro e-mail ou solicitar outro link</button>}

      {reset && recoveryStatus === "ready" && <form className="auth-form" noValidate onSubmit={saveNewPassword}>
        <TextField
          name="new-password"
          type="password"
          label="Nova senha"
          placeholder="Digite a nova senha..."
          icon={LockKeyhole}
          autoComplete="new-password"
          value={password}
          onChange={event => { setPassword(event.target.value); setPasswordError(""); }}
          error={passwordError}
        />
        <ul className="auth-password-requirements" aria-label="Requisitos da senha">
          {[
            [rules.length, "8 caracteres"],
            [rules.upper && rules.lower, "Maiúscula e minúscula"],
            [rules.number, "Um número"],
            [rules.special, "Um símbolo (!@#...)"],
          ].map(([valid, label]) => <li className={valid ? "is-valid" : ""} key={String(label)}><Check aria-hidden="true" />{label}</li>)}
        </ul>
        <TextField
          name="confirm-password"
          type="password"
          label="Confirme a nova senha"
          placeholder="Confirme a nova senha..."
          icon={LockKeyhole}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={event => { setConfirmPassword(event.target.value); setConfirmPasswordError(""); }}
          error={confirmPasswordError}
        />
        {factors.length > 0 && <>
          <p role="status" className="auth-security-note"><LockKeyhole />Para concluir, confirme o código do autenticador da sua conta JobForged.</p>
          {factors.length > 1 && <SelectField label="Autenticador" value={factorId} onValueChange={value => { setFactorId(value); setOtp(""); setOtpError(""); }} options={factors.map(factor => ({value: factor.id, label: factor.name}))} />}
          <TextField name="recovery-otp" label="Código do autenticador" format="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} error={otpError} onChange={event => { setOtp(event.target.value.replace(/\D/g, "").slice(0, 6)); setOtpError(""); }} />
        </>}
        <p className="auth-security-note"><LockKeyhole />Ao concluir, as sessões anteriores da conta serão encerradas.</p>
        <ActionButton type="submit" disabled={loading} className="auth-submit">
          <LoadingLabel loading={loading} idle="Salvar nova senha" />
        </ActionButton>
      </form>}

      {reset && recoveryStatus === "done" && <div className="auth-confirmation">
        <span><Check /></span>
        <h2>Senha atualizada</h2>
        <p>{backofficeSecurity ? "Entre com a nova senha para abrir a tela de Segurança do BackOffice e continuar com o autenticador." : "Sua nova senha já pode ser usada para entrar na JobForged."}</p>
      </div>}

      {reset && recoveryStatus === "invalid" && <div role="alert" className="auth-security-note"><LockKeyhole />{recoveryError}</div>}
      <Link className="auth-back" href={backofficeSecurity ? centralLoginUrl : candidateBrand?candidateBrand.home+"?acesso=entrar":"/login"}><ArrowLeft />{backofficeSecurity ? "Entrar e abrir Segurança" : "Voltar ao login"}</Link>
      {reset && recoveryStatus === "invalid" && <Link className="auth-back" href={brandedRecoveryPath("/recuperar-senha",candidateBrand)}><Mail />Solicitar outro link</Link>}
      {notice && <AppToast notice={notice} onClose={() => setNotice(null)} />}
    </AuthShell>
  );
}
