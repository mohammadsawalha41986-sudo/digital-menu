import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { prisma } from '@/server/db/client';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { ChannelCalculator } from './calculator';

export default async function ChannelPricingPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const user = await requireUser();
  await requireTenantContext(user, businessId, 'VIEWER').catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { currency: true, publicId: true } });
  if (business?.publicId !== ASAD_MENU_ID) notFound();

  return (
    <>
      <header className="admin__header" lang="ar" dir="rtl">
        <div>
          <h1 className="admin__title">تسعير قنوات البيع</h1>
          <p className="admin__subtitle">أدخل رسوم اتفاقيتك لكل قناة. تُحتسب النسب على سعر الصنف بعد خصم المطعم، وتبقى المقارنة في هذه الصفحة حتى إغلاقها.</p>
        </div>
      </header>
      <ChannelCalculator currency={business.currency} />
    </>
  );
}
