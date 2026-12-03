import { headers } from 'next/headers';
import { forbidden, unauthorized } from 'next/navigation';
import { NextRequest } from 'next/server';
import { readSession, requestDatabase } from '@/app/api/auth/_server';
import { BackofficeManagementClient } from '@/app/components/admin/BackofficeManagementClient';
import { BackofficeVerificationClient } from '@/app/components/admin/BackofficeVerificationClient';
import type { BackofficeSection } from '@/app/components/admin/backoffice-model';

export async function BackofficePage({ section = 'overview', companyId }: { section?: BackofficeSection; companyId?: string }) {
  const incoming = await headers();
  const request = new NextRequest('https://test.jobforged.com/backoffice', { headers: incoming });
  const session = await readSession(request, new Headers());
  if (!session) unauthorized();
  if (!session.platformAdmin) forbidden();

  const status = await requestDatabase('rpc/security_status', session.accessToken, {}).catch(() => null);
  const verification = status?.ok ? await status.json().catch(() => null) as { recentMfa?: unknown } | null : null;
  if (verification?.recentMfa !== true) return <BackofficeVerificationClient section={section} />;

  return <BackofficeManagementClient email={session.email} section={section} companyId={companyId} deletionEnabled={process.env.APP_ENV === 'test'} />;
}
