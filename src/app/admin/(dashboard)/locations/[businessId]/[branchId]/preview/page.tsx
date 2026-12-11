import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { requireBranchContext, TenantAccessError } from '@/server/tenancy/context';
import { getProfileForPreview } from '@/server/profile/repository';
import { renderProfile, type SearchParams } from '@/server/profile/render';

export default async function BranchPreview({ params, searchParams }: {
  params: Promise<{ businessId: string; branchId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ businessId, branchId }, query, user] = await Promise.all([params, searchParams, requireUser()]);
  await requireBranchContext(user, businessId, branchId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const branch = await prisma.branch.findFirstOrThrow({
    where: { id: branchId, businessId },
    select: { key: true },
  });
  const profile = await getProfileForPreview(businessId, { branchKey: branch.key });
  if (!profile || profile.activeBranchKey !== branch.key) notFound();
  return renderProfile(profile, query, { preview: true });
}
