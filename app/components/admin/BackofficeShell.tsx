"use client";
import {SessionPrivacyBoundary} from "../auth/SessionPrivacyBoundary";

import type { ReactNode } from 'react';
import { Building2, History, LayoutDashboard, Mail, Megaphone, Settings, ShieldCheck, Users } from 'lucide-react';
import { WorkspaceShell } from '@/app/components/ui/WorkspaceShell';
import { BackofficeLogout } from './BackofficeLogout';
import { backofficeSections, defaultPlatformSettings, type BackofficeSection } from './backoffice-model';

const icons = [LayoutDashboard, Building2, Users, Mail, Megaphone, Settings, History, ShieldCheck, Settings];

export function BackofficeShell({ section, brand = defaultPlatformSettings.platform_name, actions, children }: {
  section: BackofficeSection; brand?: string; actions?: ReactNode; children: ReactNode;
}) {
  const active = section === 'company' ? 'companies' : section;
  return <SessionPrivacyBoundary platformAdmin><WorkspaceShell
    className="backoffice-workspace"
    items={backofficeSections.map((item, index) => ({ label: item.label, href: `/backoffice${item.path}`, icon: icons[index], active: item.id === active }))}
    logo="/brand/jobforged-symbol.svg"
    brand={brand}
    title={brand}
    subtitle="Administração interna"
    actions={<>{actions}<BackofficeLogout /></>}
  >{children}</WorkspaceShell></SessionPrivacyBoundary>;
}
