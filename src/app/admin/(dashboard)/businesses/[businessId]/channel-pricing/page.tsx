
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { requireTenantContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { prisma } from '@/server/db/client';
import { isFoodBusinessType } from '@/server/admin/validation';
import { ChannelCalculator } from './calculator';
import { ChannelCatalogue } from './catalogue';
import { ChannelListingError, getChannelCatalogue, isSalesChannel } from '@/server/admin/channel-listings';
import { SALES_CHANNELS } from '@/lib/channel-pricing';

export default async function ChannelPricingPage({ params, searchParams }: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ item?: string; channel?: string; scope?: string }>;
}) {
  const { businessId } = await params;
  const user = await requireUser();
  const context = await requireTenantContext(user, businessId, 'VIEWER').catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { currency: true, publicId: true, type: true } });
  if (!business || !isFoodBusinessType(business.type)) notFound();

  const { item, channel, scope } = await searchParams;
  const draft = scope === 'draft';
  const selectedChannel = typeof channel === 'string' && isSalesChannel(channel) ? channel : SALES_CHANNELS[0];
  const catalogue = roleAtLeast(context.role, 'EDITOR')
    ? await getChannelCatalogue(user, businessId, typeof item === 'string' ? item : undefined, selectedChannel, draft).catch((error) => {
      if (error instanceof ChannelListingError || error instanceof TenantAccessError) notFound();
      throw error;
    })
    : null;

  return (
    <>
      <header className="admin__header" lang="ar" dir="rtl">
        <div>
          <h1 className="admin__title"><AdminText ar={"تسعير قنوات البيع"} en={"Channel pricing"} both={"تسعير قنوات البيع"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"أدخل رسوم اتفاقيتك لكل قناة. تُحتسب النسب على سعر الصنف بعد خصم المطعم، وتبقى المقارنة في هذه الصفحة حتى إغلاقها."} /></p>
        </div>
      </header>
      {catalogue ? <ChannelCatalogue businessId={businessId} channel={selectedChannel} catalogue={catalogue} draft={draft} /> : null}
      <h2 lang="ar" dir="rtl"><AdminLabel value={"حاسبة تسعير مستقلة"} /></h2>
      <ChannelCalculator businessId={businessId} currency={business.currency} />
    </>
  );
}
