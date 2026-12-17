import type { Metadata } from 'next';
import { cache } from 'react';
import { prisma } from '@/server/db/client';
import { notFound, redirect } from 'next/navigation';
import { getPublicProfile } from '@/server/profile/repository';
import { renderProfile, type SearchParams } from '@/server/profile/render';
import { buildProfileMetadata } from '@/server/profile/metadata';

/**
 * PERMANENT BRANCH PROFILE — `/m/{publicId}/b/{branchKey}` (master spec §85).
 *
 * A branch has its own permanent QR. The path extends the business path rather
 * than replacing it, so both codes stay valid forever and a branch QR keeps
 * working even if branch content changes (GOALS I1, I2).
 */

interface PageProps {
  params: Promise<{ publicId: string; branchKey: string }>;
  searchParams: Promise<SearchParams>;
}

const loadWorkspace = cache((publicId: string, key: string) => prisma.branch.findFirst({
  where: { key, business: { publicId, status: 'ACTIVE' }, workspaceBusinessId: { not: null } },
  select: { isActive: true, deletedAt: true, legacyMenuFallback: true, workspaceBusiness: { select: {
    publicId: true, status: true, branches: { where: { key, isActive: true, deletedAt: null }, select: { key: true }, take: 1 },
  } } },
}));

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { publicId, branchKey } = await params;
  const profile = await getPublicProfile(publicId, { branchKey });
  return buildProfileMetadata(profile?.activeBranchKey === branchKey ? profile : null, await searchParams, { branchKey });
}

export default async function BranchProfilePage({ params, searchParams }: PageProps) {
  const { publicId, branchKey } = await params;

  const workspace = await loadWorkspace(publicId.toUpperCase(), branchKey);
  if (workspace && !(workspace.legacyMenuFallback && workspace.workspaceBusiness?.status === 'DRAFT')) {
    if (!workspace.isActive || workspace.deletedAt || workspace.workspaceBusiness?.status !== 'ACTIVE') notFound();
    const query = await searchParams;
    const lang = query.lang === 'ar' || query.lang === 'en' ? `?lang=${query.lang}` : '';
    const location = workspace.workspaceBusiness.branches[0];
    const path = location ? `/b/${encodeURIComponent(location.key)}` : '';
    redirect(`/m/${workspace.workspaceBusiness.publicId}${path}${lang}`);
  }
  const profile = await getPublicProfile(publicId, { branchKey });
  if (!profile || profile.activeBranchKey !== branchKey) notFound();

  return renderProfile(profile, await searchParams);
}
