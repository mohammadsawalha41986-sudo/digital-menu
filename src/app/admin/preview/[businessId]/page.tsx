import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/server/auth/current-user';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { getProfileForPreview } from '@/server/profile/repository';
import { renderProfile, type SearchParams } from '@/server/profile/render';
import { withPreviewTheme, withPreviewStorefront } from '@/server/profile/preview-theme';

export const dynamic = 'force-dynamic';

/**
 * The builder's preview surface.
 *
 * It renders the *real* profile through the *real* render path — same query,
 * same read model, same templates, same brand tokens. The only differences are
 * that it can see a draft business and unpublished menus, and that it records
 * no analytics.
 *
 * That matters more than it sounds: a preview built from its own mock renderer
 * drifts from the live page, and the drift is only discovered by a customer.
 * Here there is nothing to drift.
 *
 * Access is staff-only and tenant-scoped: a business the signed-in user has no
 * grant on is a 404, exactly as it would be if it did not exist.
 */
export default async function BuilderPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { businessId } = await params;

  // An unauthenticated request must be redirected, not thrown at. This route
  // is loaded inside iframes, and an uncaught error there renders as a broken
  // frame with no explanation — which is exactly how a preview defect hides.
  const user = await getCurrentUser();
  if (!user) redirect(`/admin/login?next=/admin/preview/${businessId}`);

  const context = await requireTenantContext(user, businessId, 'VIEWER').catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const resolved = await searchParams;
  const branchKey = typeof resolved.branch === 'string' ? resolved.branch : null;
  const menuKey = typeof resolved.menu === 'string' ? resolved.menu : null;

  const profile = await getProfileForPreview(context.businessId, { branchKey, menuKey });
  if (!profile) notFound();

  // `?template=` lets the style picker show the owner's own menu in a style
  // they have not chosen yet. It is a rendering override for this response
  // only — nothing is written, and resolveTemplate falls back for a key that
  // does not exist, so a stale link cannot produce a blank page.
  const template = typeof resolved.template === 'string' ? resolved.template : null;
  // `?variant=` does the same for the photo layout picker.
  const variant = typeof resolved.variant === 'string' ? resolved.variant : null;
  const themeKey = typeof resolved.theme === 'string' ? resolved.theme : null;
  const layoutKey = typeof resolved.layout === 'string' ? resolved.layout : null;

  // Theme Library previews are response-only. They deliberately reuse the
  // public read model and renderer, but never write a MenuDesign row. This is
  // what makes browsing ten designs safe: prices, content, media and the
  // permanent QR cannot change before the operator presses Apply.
  const previewProfile = withPreviewStorefront(
    withPreviewTheme(profile, themeKey, layoutKey),
    typeof resolved.preset === 'string' ? resolved.preset : null,
    typeof resolved.recommended === 'string' ? resolved.recommended : null,
  );

  return renderProfile(
    template || variant
      ? {
          ...previewProfile,
          templateKey: template ?? previewProfile.templateKey,
          variantKey: variant ?? 'a',
        }
      : previewProfile,
    resolved,
    { preview: true },
  );
}
