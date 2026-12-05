"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ActionButton, WorkspaceState } from "@/app/components/ui";
import { clientFailureKind } from "@/shared/client-error.mjs";

export default function VacanciesError({ error, reset }: { error: Error; reset: () => void }) {
  const kind = clientFailureKind(error);
  useEffect(() => { console.error(`[JobForged] vacancies-${kind}`); }, [kind]);

  return <main className="jf-session-state">
    <WorkspaceState kind="error" title="Não foi possível abrir Vagas"
      description="Recarregue o módulo ou acesse a Visão geral da empresa."
      action={<div className="jf-form-actions__buttons">
        <ActionButton onClick={kind === "outdated-assets" ? () => window.location.reload() : reset}>Recarregar Vagas</ActionButton>
        <Link className="jf-action jf-action--secondary" href="/app/home">Voltar à Visão geral</Link>
      </div>}/>
  </main>;
}
