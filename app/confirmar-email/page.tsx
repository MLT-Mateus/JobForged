import {CandidateBrand} from "@/app/components/personalization/CandidateBrand";
import {candidateAuthBrand} from "@/app/lib/candidate-auth-brand";
import type { Metadata } from "next";
import { ConfirmEmailClient } from "@/app/components/auth/ConfirmEmailClient";

export const metadata: Metadata = { title: "JobForged | Confirmar e-mail" };
export default async function Page({ searchParams }: { searchParams: Promise<{ empresa?:string; token_hash?: string; type?: string }> }) {
  const params = await searchParams;
  const brand=await candidateAuthBrand(params.empresa);
  const content=<ConfirmEmailClient tokenHash={params.token_hash ?? ""} type={params.type ?? ""} />;
  return brand?<CandidateBrand {...brand}>{content}</CandidateBrand>:content;
}
