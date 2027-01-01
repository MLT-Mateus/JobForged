import {recoveryEmailContext} from '@/app/lib/recovery-context';
import {brandedRecoveryPath} from '@/app/lib/recovery-links';
import {centralOrigin} from '@/app/api/auth/session-origin';
import {CandidateBrand} from "@/app/components/personalization/CandidateBrand";
import {candidateAuthBrand} from "@/app/lib/candidate-auth-brand";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { PasswordRecoveryClient } from "@/app/components/auth/AuthClient";
import { getRecoveryAccess } from "@/app/api/auth/_server";

export const metadata: Metadata = { title: "JobForged | Redefinir senha", referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ empresa?:string; origem?:string;contexto?:string; token_hash?: string | string[]; type?: string | string[] }> }) {
  const [params, requestHeaders] = await Promise.all([searchParams, headers()]);
  const type = params.type === "recovery" || params.type === "invite" ? params.type : "";
  const hash = typeof params.token_hash === "string" && /^\S{16,512}$/.test(params.token_hash) ? params.token_hash : "";
  const canResume = params.token_hash === undefined && !!getRecoveryAccess({ headers: requestHeaders });
  const context=recoveryEmailContext(params.contexto);
  const brand=await candidateAuthBrand(context?.slug||params.empresa,context?.origin||params.origem);
  const resume=new URL(brandedRecoveryPath('/redefinir-senha',brand),centralOrigin());if(type)resume.searchParams.set('type',type);
  const resumePath=resume.pathname+resume.search;
  const content=<PasswordRecoveryClient reset resumePath={resumePath} centralLoginUrl={centralOrigin()+'/login?next=%2Fbackoffice%2Fseguranca'} initialTokenHash={type ? hash : ""} recoveryType={type} canResume={canResume} />;
  return brand?<CandidateBrand {...brand}>{content}</CandidateBrand>:content;
}
