import 'server-only';
import type { ComponentProps } from 'react';
import type { AuthenticatedUser } from '@/server/tenancy/context';
import type { getBusinessForAdmin } from '@/server/admin/business-service';
import type { listMedia } from '@/server/media/service';
import { listHeroBanners, MAX_BANNERS } from '@/server/admin/hero-banners';
import { parseWorkingHours } from '@/server/business/hours';
import { formatLocalDateTime } from '@/server/offers/datetime';
import { derivativeUrl } from '@/server/media/derivatives';
import {
  addHeroBannerAction,
  deleteHeroBannerAction,
  moveHeroBannerAction,
  saveHeroBannerAction,
  setHeroIntervalAction,
} from '@/server/admin/actions';
import { uploadHeroBannerAction } from '@/server/admin/media-actions';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import type { HeroBanners } from './build/[businessId]/[step]/steps/hero-banners';

export async function heroBannerProps(
  user: AuthenticatedUser,
  business: Awaited<ReturnType<typeof getBusinessForAdmin>>,
  media: Awaited<ReturnType<typeof listMedia>>,
): Promise<ComponentProps<typeof HeroBanners>> {
  const timezone = parseWorkingHours(business.workingHours)?.timezone ?? 'Asia/Riyadh';
  return {
    banners: (await listHeroBanners(user, business.id)).map((banner) => ({
      id: banner.id,
      url: media.find(({ id }) => id === banner.mediaId)?.url ?? '',
      isVisible: banner.isVisible,
      headingAr: banner.headingAr ?? '',
      headingEn: banner.headingEn ?? '',
      subheadingAr: banner.subheadingAr ?? '',
      subheadingEn: banner.subheadingEn ?? '',
      ctaLabelAr: banner.ctaLabelAr ?? '',
      ctaLabelEn: banner.ctaLabelEn ?? '',
      ctaUrl: banner.ctaUrl ?? '',
      startsLocal: formatLocalDateTime(banner.startsAt, timezone),
      endsLocal: formatLocalDateTime(banner.endsAt, timezone),
      overlay: banner.overlay,
      focalX: banner.focalX,
      focalY: banner.focalY,
      mobileFocalX: banner.mobileFocalX,
      mobileFocalY: banner.mobileFocalY,
    })),
    library: media
      .filter((image) => image.contentType?.startsWith('image/'))
      .map((image) => ({
        id: image.id,
        thumb: image.derivativeWidths.includes(320) ? derivativeUrl(image.url, 320) : image.url,
        name: image.originalName ?? image.altAr ?? 'photo',
      })),
    intervalSec: business.heroIntervalSec,
    layout: readStorefrontConfig(business.brandTheme?.storefrontConfig).heroBannerLayout,
    max: MAX_BANNERS,
    actions: {
      add: addHeroBannerAction.bind(null, business.id, business.publicId),
      upload: uploadHeroBannerAction.bind(null, business.id, business.publicId),
      save: saveHeroBannerAction.bind(null, business.id, business.publicId),
      move: moveHeroBannerAction.bind(null, business.id, business.publicId),
      remove: deleteHeroBannerAction.bind(null, business.id, business.publicId),
      interval: setHeroIntervalAction.bind(null, business.id, business.publicId),
    },
  };
}
