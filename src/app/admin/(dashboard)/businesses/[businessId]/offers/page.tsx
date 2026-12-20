
import { randomUUID } from 'node:crypto';
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { listOffersForAdmin } from '@/server/offers/service';
import { TenantAccessError } from '@/server/tenancy/context';
import { deleteOfferAction, upsertOfferAction, saveDailyOfferLayoutAction } from '@/server/admin/offer-actions';
import { formatMinorAsDecimal } from '@/lib/money';
import { listMedia } from '@/server/media/service';
import { formatLocalDateTime } from '@/server/offers/datetime';
import { OfferManager } from './offer-manager';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

export const dynamic = 'force-dynamic';

export default async function OffersPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const [offers, media] = await Promise.all([listOffersForAdmin(user, businessId), listMedia(user, businessId)]);

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"العروض"} en={"Offers"} both={"Offers"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Scheduling is enforced at read time, so an expired offer disappears from the profile on its own — no job has to run for that to happen."} /></p>
        </div>
      </header>

      <OfferManager
        initialKey={"daily-" + randomUUID().slice(0, 12)}
        businessId={business.id}
        publicId={business.publicId}
        currency={business.currency}
        media={media.filter(row => row.contentType.startsWith('image/')).map(row => ({ id: row.id, label: row.altAr || row.altEn || row.originalName || row.id, url: row.url }))}
        dishes={business.menus.flatMap(menu => menu.categories.filter(cat => cat.isActive && !cat.archivedAt).flatMap(cat => cat.items.filter(item => item.availability === "AVAILABLE").map(item => ({ id: item.id, nameAr: item.nameAr, nameEn: item.nameEn, descriptionAr: item.descriptionAr, descriptionEn: item.descriptionEn, price: item.priceMinor === null ? null : formatMinorAsDecimal(item.priceMinor, item.currency), imageMediaId: item.imageMediaId, categoryAr: cat.nameAr, categoryEn: cat.nameEn }))))}
        offers={offers.map((offer) => ({
          id: offer.id,
          key: offer.key,
          titleAr: offer.titleAr,
          titleEn: offer.titleEn,
          state: offer.state,
          descriptionAr: offer.descriptionAr, descriptionEn: offer.descriptionEn,
          ctaLabelAr: offer.ctaLabelAr, ctaLabelEn: offer.ctaLabelEn, ctaUrl: offer.ctaUrl,
          originalPrice: offer.originalPriceMinor === null ? null : formatMinorAsDecimal(offer.originalPriceMinor, business.currency),
          isActive: offer.isActive, isFeatured: offer.isFeatured, sortOrder: offer.sortOrder, timezone: offer.timezone,
          startsLocal: formatLocalDateTime(offer.startsAt, offer.timezone),
          endsLocal: formatLocalDateTime(offer.endsAt, offer.timezone),
          imageMediaId: offer.imageMediaId, discountPercent: offer.discountPercent,
          placement: offer.placement,
          startsAt: offer.startsAt?.toISOString() ?? null,
          endsAt: offer.endsAt?.toISOString() ?? null,
          offerPrice:
            offer.offerPriceMinor === null
              ? null
              : formatMinorAsDecimal(offer.offerPriceMinor, business.currency),
        }))}
        layout={readStorefrontConfig(business.brandTheme?.storefrontConfig).dailyOfferLayout}
        saveLayout={saveDailyOfferLayoutAction.bind(null,business.id)}
        upsertOffer={upsertOfferAction.bind(null, business.id, business.publicId)}
        deleteOffer={deleteOfferAction}
      />
    </>
  );
}
