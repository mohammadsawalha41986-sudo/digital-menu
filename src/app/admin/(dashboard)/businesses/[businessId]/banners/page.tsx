
import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { requireTenantContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { listMedia } from '@/server/media/service';
import { HeroBanners } from '../../../build/[businessId]/[step]/steps/hero-banners';
import { heroBannerProps } from '../../../hero-banner-props';

export const dynamic = 'force-dynamic';

export default async function BannersPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const user = await requireUser();

  const context = await requireTenantContext(user, businessId, 'VIEWER').catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const [business, media] = await Promise.all([
    getBusinessForAdmin(user, context.businessId),
    listMedia(user, context.businessId),
  ]);
  const editor = await heroBannerProps(user, business, media);

  return (
    <>
      <header className="admin__header">
        <h1 className="admin__title"><AdminText ar={"البنرات الإعلانية"} en={"Banners"} both={"البنرات الإعلانية · Banners"} /></h1>
      </header>
      {roleAtLeast(context.role, 'MANAGER') ? <p><a className="admin__button admin__button--secondary" href={`/admin/businesses/${businessId}/design#responsive-banner-settings`}><AdminText ar="إعدادات ملاءمة الصورة لجميع الأجهزة" en="Responsive banner settings" /></a></p> : null}
      <HeroBanners {...editor} readOnly={!roleAtLeast(context.role, 'EDITOR')} />
    </>
  );
}
