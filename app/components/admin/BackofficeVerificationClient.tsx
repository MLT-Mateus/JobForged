"use client";

import { ActionButton, InlineNotice, WorkspacePageHeader } from '@/app/components/ui';
import { BackofficeShell } from './BackofficeShell';
import { SecurityClient } from './SecurityClient';
import { backofficeSections, defaultPlatformSettings, type BackofficeSection } from './backoffice-model';

export function BackofficeVerificationClient({ section }: { section: BackofficeSection }) {
  const title = section === 'company' ? 'Detalhes da empresa' : backofficeSections.find(item => item.id === section)?.label ?? 'Backoffice';

  return <BackofficeShell section={section}>
    <div className="admin-main jf-workspace-stack">
      <WorkspacePageHeader section="Backoffice" title={title} />
      <InlineNotice tone="info">
        Você entrou com sua senha. Confirme o autenticador para liberar os módulos do BackOffice.
      </InlineNotice>
      <SecurityClient
        supportUrl={defaultPlatformSettings.support_url}
        verifiedAction={<ActionButton type="button" onClick={() => window.location.reload()}>Continuar para o painel</ActionButton>}
      />
    </div>
  </BackofficeShell>;
}
