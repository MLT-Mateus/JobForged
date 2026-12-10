import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPage from "../components/LandingPage";
import HumanRadar from "./HumanRadar";
import "./human-radar.css";
import { publicPageMetadata } from "../lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return {
    ...publicPageMetadata("/lp"),
    title: "JobForged | Recrutar é conhecer pessoas",
    description: "Organize vagas, candidaturas e entrevistas para dar mais contexto às decisões do seu RH.",
    robots: { index: false, follow: true },
  };
}

export default function PeopleLanding() {
  if (process.env.APP_ENV === "live") notFound();
  return <LandingPage people peopleHero={<HumanRadar />} />;
}
