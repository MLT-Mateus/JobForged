import {CandidateBrand} from "@/app/components/personalization/CandidateBrand";
import {candidateAuthBrand} from "@/app/lib/candidate-auth-brand";
import type { Metadata } from "next";
import { PasswordRecoveryClient } from "@/app/components/auth/AuthClient";
export const metadata: Metadata = { title: "JobForged | Recuperar acesso" };
export default async function Page() { const brand=await candidateAuthBrand();const content=<PasswordRecoveryClient/>;return brand?<CandidateBrand {...brand}>{content}</CandidateBrand>:content; }
