import type { Metadata } from "next";
import { BackofficePage } from "./BackofficePage";
import "@/app/components/admin/admin.css";

export const metadata: Metadata = { title: "JobForged | Backoffice" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <BackofficePage />;
}
