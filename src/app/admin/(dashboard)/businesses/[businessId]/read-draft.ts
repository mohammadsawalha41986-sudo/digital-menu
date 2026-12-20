import { parseMenuText } from '@/lib/menu-text';
import { minorUnitDigits } from '@/lib/money';
import { workingHoursFromForm } from '@/server/business/hours';
import { hoursLine } from '@/templates/street-food/sabah/hours';
import { resolveStorefrontPreset } from '@/templates/street-food/sabah/storefront-presets';
import { parseLatLng } from '@/lib/delivery';
import { CHANNEL_METADATA, resolveChannelBySlugOrName } from '@/lib/channel-pricing';
import { isDiscountMode } from '@/lib/discount';
import type { MenuDraft } from '@/templates/street-food/menu-draft';
import { categoryNavigationFromForm } from '@/templates/street-food/sabah/category-navigation';
import { dailyOfferLayoutFromForm } from '@/templates/street-food/sabah/daily-offer-layout';
import { heroBannerLayoutFromForm } from '@/templates/street-food/sabah/hero-banner-layout';
import {
  isSectionStyle,
  readDeviceSectionStyles,
  readSectionBannerPosition,
} from '@/templates/street-food/sabah/section-layout';
import { STOREFRONT_CONTROLS, readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

export type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// Form data stays in the editor. Only customer-facing properties cross into the frame.
export function readDraft(field: Field, page: string, upload?: string): MenuDraft | undefined {
  const row = field.closest<HTMLElement>('[data-dish-row],[data-quick-item]');
  const category = field.closest<HTMLElement>('[data-preview-category]');
  const form = field.form;
  const data = form ? new FormData(form) : new FormData();
  if (!form && row) {
    row.querySelectorAll<Field>('[name]').forEach((input) => data.set(input.name, input.value));
  }
  const get = (key: string) => String(data.get(key) ?? '');
  const amount = (key: string) => {
    const value = get(key)
      .trim()
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
      .replace('٫', '.');
    return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
  };
  const text = {
    nameAr: get('nameAr'),
    nameEn: get('nameEn'),
    descriptionAr: get('descriptionAr'),
    descriptionEn: get('descriptionEn'),
  };
  const image = upload ?? form?.querySelector<HTMLOptionElement>('option[data-image]:checked')?.dataset.image;
  const mode = get('mode');
  const selectedKey = (name: string) =>
    form?.querySelector<HTMLElement>('[name="' + name + '"] option:checked, input[name="' + name + '"]')
      ?.dataset.previewKey;
  const checkedKeys = (name: string) =>
    Array.from(
      form?.querySelectorAll<HTMLInputElement>('input[name="' + name + '"]:checked') ?? [],
      (n) => n.dataset.previewKey ?? '',
    ).filter(Boolean);
  if (data.has('operation') && data.has('itemCode')) {
    const ids = data.getAll('itemCode').map(String);
    const value = get('value');
    switch (get('operation')) {
      case 'availability':
        return {
          dishes: ids.map((id) => ({ id, isUnavailable: value === 'UNAVAILABLE' })),
          hidden: value === 'HIDDEN',
        };
      case 'category':
        return { move: { ids, to: value } };
      case 'feature':
        return { dishes: ids.map((id) => ({ id, isPopular: value === 'true' })) };
      case 'delete':
        return { hidden: true, dishes: ids.map((id) => ({ id })) };
      case 'adjust-price':
        return { adjustment: { ids, amount: amount('value') ?? 0, kind: 'percent' } };
      case 'set-price':
        if (amount('value') !== undefined)
          return {
            dishes: ids.map((id) => ({ id, price: amount('value'), sale: undefined, noPrice: false })),
          };
        break;
      case 'add-tag':
      case 'remove-tag':
        return {
          tagEdit: {
            ids,
            add: get('operation') === 'add-tag',
            tags: value
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          },
        };
    }
  }
  const bulk = field.closest<HTMLElement>('[data-price-codes]');
  if (bulk) {
    const ids: string[] = JSON.parse(bulk.dataset.priceCodes ?? '[]');
    const adjustment = Number(bulk.querySelector('input')?.value);
    return {
      adjustment: {
        ids,
        kind: bulk.querySelector('select')?.value ?? 'fixed',
        amount: Number.isFinite(adjustment) ? adjustment : 0,
      },
    };
  }
  if (data.has('targetId')) {
    const to = selectedKey('targetId');
    if (to) return { move: { to, ids: checkedKeys('itemId') } };
  }
  if (data.has('hours_timezone')) {
    const workingHours = workingHoursFromForm(data);
    const line = hoursLine(workingHours);
    const name = field.name.split('_')[1];
    const day = field.closest('tr')?.querySelector('th')?.textContent ?? name;
    const periods = [1, 2]
      .map((n) =>
        [get('hours_' + name + '_opens' + n), get('hours_' + name + '_closes' + n)]
          .filter(Boolean)
          .join(' – '),
      )
      .filter(Boolean);
    return {
      restaurant: { workingHours, openingHoursAr: line.ar, openingHoursEn: line.en },
      focus: 'location',
      details: {
        title: day ?? '',
        lines: [
          get('hours_timezone'),
          data.has('hours_' + name + '_closed') ? 'مغلق · Closed' : periods.join(' / '),
          line.ar,
        ].filter(Boolean),
      },
    };
  }
  const delivery = field.closest('.dl');
  if (delivery) {
    const number = (v: string) => Number(v.replace(/[٫،,]/g, '.'));
    const origin = parseLatLng(
      ['lat', 'lng']
        .map((k) => delivery.querySelector<HTMLInputElement>('[data-coordinate="' + k + '"]')?.value)
        .join(','),
    );
    const zones = Array.from(delivery.querySelectorAll('tbody tr'))
      .map((tr) => {
        const [nameAr, nameEn, maxKm, fee] = Array.from(tr.querySelectorAll('input'), (i) => i.value);
        return { nameAr, nameEn, maxKm: number(maxKm ?? ''), fee: number(fee ?? '') };
      })
      .filter((z) => Number.isFinite(z.fee) && Number.isFinite(z.maxKm));
    return {
      restaurant: { delivery: { origin, zones } },
      details: {
        title: 'التوصيل · Delivery',
        lines: [
          ...(origin ? [origin.lat + ', ' + origin.lng] : []),
          ...zones.map((z) =>
            [z.nameAr || z.nameEn, z.maxKm + ' km', z.fee].filter((v) => v !== undefined).join(' · '),
          ),
        ],
      },
    };
  }
  if (data.has('rewardName')) {
    const currency = form?.querySelector<HTMLInputElement>('[name=spendStep]')?.dataset.currency ?? 'SAR';
    const rewardName = get('rewardName'),
      rewardCost = amount('rewardCost') ?? 0,
      pointsPerStep = amount('pointsPerStep') ?? 0;
    return {
      loyalty: data.has('enabled')
        ? {
            rewardName,
            rewardCost,
            pointsPerStep,
            currency,
            spendStepMinor: Math.round((amount('spendStep') ?? 0) * 10 ** minorUnitDigits(currency)),
          }
        : null,
      hidden: !data.has('enabled'),
      details: {
        title: rewardName,
        lines: [rewardCost + ' نقطة · points', pointsPerStep + ' / ' + get('spendStep') + ' ' + currency],
      },
    };
  }
  if (
    page === 'channels' &&
    data.has('channel') &&
    !data.has('itemId') &&
    form?.querySelector('[name=isEnabled]')
  ) {
    const channel = get('channel');
    const known = resolveChannelBySlugOrName(channel);
    const meta = known ? CHANNEL_METADATA[known] : undefined;
    const nameAr = get('displayNameAr') || meta?.nameAr || channel,
      nameEn = get('displayNameEn') || meta?.nameEn || nameAr;
    return {
      channel: {
        channel,
        slug: meta?.slug ?? 'draft',
        nameAr,
        nameEn,
        brandBg: meta?.brandBg ?? '#152943',
        brandFg: meta?.brandFg ?? '#fff',
        shortMark: meta?.shortMark ?? nameAr.slice(0, 2),
        logoUrl: get('logoUrl').startsWith('https://') ? get('logoUrl') : null,
        trackedUrl: '#',
      },
      hidden: !data.has('isEnabled') || !data.has('showOnStorefront'),
      focus: 'channels',
      details: { title: nameAr, lines: [nameEn] },
    };
  }
  if (data.has('seconds')) return { intervalMs: (amount('seconds') ?? 6) * 1000, focus: 'hero' };
  if (data.has('price') && ['channels', 'branches', 'channel-pricing'].includes(page)) {
    const ids = data.has('itemId')
      ? [selectedKey('itemId')].filter((key): key is string => !!key)
      : checkedKeys('listing');
    const price = amount('price');
    const availability = get('availability');
    const available = form?.querySelector('[name=available]') ? data.has('available') : undefined;
    if (ids.length)
      return {
        dishes: ids.map((id) => ({
          id,
          ...(price !== undefined
            ? { price: Math.max(0, price - (amount('discount') ?? 0)), noPrice: false, sale: undefined }
            : {}),
          ...(availability || available !== undefined
            ? { isUnavailable: availability.toLowerCase() === 'unavailable' || available === false }
            : {}),
        })),
        hidden: availability === 'HIDDEN',
      };
  }
  if (form?.matches('[data-focal-editor]')) {
    const src = form.querySelector('img')?.getAttribute('src');
    if (src)
      return {
        focal: {
          image: src,
          position: Number(get('focalX')) * 100 + '% ' + Number(get('focalY')) * 100 + '%',
        },
      };
  }
  if (data.has('themeKey') && data.has('layoutKey'))
    return {
      visibility: {
        prices: data.has('showPrices'),
        images: data.has('showImages'),
        calories: data.has('showCalories'),
      },
      focus: 'menu',
    };
  if (page === 'design' && upload)
    return { welcomeImage: upload, details: { title: 'صورة الترحيب · Welcome', image: upload, lines: [] } };
  const previewPanel = field.closest('.design__preview');
  if (data.has('preset') || previewPanel) {
    const preset = resolveStorefrontPreset(previewPanel?.querySelector('select')?.value ?? get('preset'));
    const usePresetLayout =
      previewPanel?.querySelector<HTMLInputElement>('input[type=checkbox]')?.checked ??
      data.has('usePresetLayout');
    const config: MenuDraft['config'] = { preset: preset.key, usePresetLayout };
    if (!previewPanel) for (const { key } of STOREFRONT_CONTROLS) config[key] = data.has(key);
    return {
      config,
      layout: usePresetLayout && preset.key !== 'classic' ? preset.layout : undefined,
      focus: 'menu',
    };
  }
  if (page === 'quick' && data.has('phone'))
    return {
      restaurant: { phone: get('phone'), phoneFormatted: get('phone'), whatsappNumber: get('whatsapp') },
      focus: 'location',
    };
  if (page === 'menus' && data.has('titleAr'))
    return { details: { title: get('titleAr') || get('titleEn'), lines: [get('titleEn'), get('status')] } };
  if (form?.id === 'bulk-discount' && isDiscountMode(mode) && data.has('itemCodes')) {
    return {
      discount: {
        mode,
        enabled: data.has('enabled'),
        value: get('value'),
        ids: data.getAll('itemCodes').map(String),
      },
    };
  }
  if (data.has('pairsWith') && get('itemCode'))
    return {
      dish: {
        id: get('itemCode'),
        isNew: data.has('isNew'),
        pairsWith: data.getAll('pairsWith').map(String).filter(Boolean),
      },
    };
  if (page === 'media' && data.has('targetType')) {
    const id = get('targetKey');
    const photo =
      image ??
      document.querySelector<HTMLImageElement>('[data-media="' + CSS.escape(get('mediaId')) + '"] img')?.src;
    if (get('targetType') === 'business-logo') return { logo: photo ?? null, focus: 'hero' };
    if (get('targetType') === 'offer' && id)
      return { offerImage: { key: id, image: photo }, focus: 'offers' };
    if (get('targetType') === 'item' && id) return { dish: { id, image: photo, imageSrcSet: undefined } };
    if (get('targetType') === 'category' && id)
      return { category: { id, image: photo, imageSrcSet: undefined } };
  }
  if (page === 'branches' && data.has('nameAr'))
    return {
      restaurant: {
        nameAr: text.nameAr,
        nameEn: text.nameEn || text.nameAr,
        addressAr: get('addressAr'),
        addressEn: get('addressEn'),
        phone: get('phone'),
        phoneFormatted: get('phone'),
        whatsappNumber: get('whatsapp'),
      },
    };
  if (data.has('categoryNavigationSettings') || data.has('heroBannerLayoutSettings')) {
    const config: MenuDraft['config'] = {};
    const order = data.getAll('pageSectionOrder').map(String);
    if (data.has('promotionSettings')) {
      config.offerPopupEnabled = data.has('offerPopupEnabled');
      config.promotionBannersEnabled = data.has('promotionBannersEnabled');
      config.popupOfferKey = get('popupOfferKey') || null;
      config.promotionBannerSlots = Object.fromEntries(
        data
          .getAll('promotionSlotOffer')
          .map((key) => [String(key), data.getAll('promotionSlot:' + key).map(String)]),
      );
    }
    if (data.has('categoryNavigationSettings')) config.categoryNavigation = categoryNavigationFromForm(data);
    if (data.has('heroBannerLayoutSettings')) {
      config.heroBannerLayout = heroBannerLayoutFromForm(data);
      const style = readStorefrontConfig(Object.fromEntries(data));
      Object.assign(config, {
        cardStyle: style.cardStyle,
        buttonStyle: style.buttonStyle,
        categoryStyle: style.categoryStyle,
      });
      for (const { key } of STOREFRONT_CONTROLS) config[key] = data.has(key);
    }
    return {
      config,
      order,
      layout: data.has('variantKey')
        ? get('variantKey') === 'b'
          ? 'list'
          : get('variantKey') === 'c'
            ? 'large'
            : 'grid'
        : undefined,
      focus: field.name.startsWith('hero') ? 'hero' : 'navigation',
    };
  }
  if (data.has('mobileColumns'))
    return { config: { dailyOfferLayout: dailyOfferLayoutFromForm(data) }, focus: 'offers' };
  if (data.has('colorPrimary') && data.has('colorAccent')) {
    return {
      brand: {
        colorPrimary: get('colorPrimary'),
        colorAccent: get('colorAccent'),
        colorSecondary: get('colorSecondary'),
        colorBackground: get('colorBackground'),
        colorSurface: get('colorSurface'),
        colorBorder: get('colorBorder'),
        colorMuted: get('colorMuted'),
        colorText: get('colorText'),
        radiusScale: get('radiusScale'),
        fontHeading: get('fontHeading'),
        fontBody: get('fontBody'),
        menuPage: get('menuPage'),
        menuCard: get('menuCard'),
        menuPrice: get('menuPrice'),
        menuSale: get('menuSale'),
        textScale: get('textScale'),
        spacing: get('spacing'),
        heroEffect: get('heroEffect'),
        dishEffect: get('dishEffect'),
        imageShape: get('imageShape'),
        backgroundStyle: get('backgroundStyle'),
        sectionOrder: data.getAll('sectionOrder').map(String),
        offersInsideMenu: get('offersInsideMenu') === 'true',
      },
    };
  }
  if (field.name === 'layout' && data.has('variantKey'))
    return { layout: field.value === 'b' ? 'list' : field.value === 'c' ? 'large' : 'grid' };
  if (field.closest('[data-hero-banners]') && upload)
    return {
      focus: 'hero',
      slide: {
        id: 'banner:draft',
        price: 0,
        image: upload,
        tagAr: '',
        tagEn: '',
        headlineAr: '',
        headlineEn: '',
        subtitleAr: '',
        subtitleEn: '',
      },
    };
  if (data.has('headingAr')) {
    return {
      focus: 'hero',
      hidden: !data.has('isVisible'),
      slide: {
        id: 'banner:' + get('id'),
        image: form?.querySelector<HTMLElement>('[data-image]')?.dataset.image ?? '',
        tagAr: '',
        tagEn: '',
        price: 0,
        overlay: amount('overlay'),
        imagePosition: Number(get('focalX')) * 100 + '% ' + Number(get('focalY')) * 100 + '%',
        imageMobilePosition:
          Number(get('mobileFocalX')) * 100 + '% ' + Number(get('mobileFocalY')) * 100 + '%',
        headlineAr: get('headingAr'),
        headlineEn: get('headingEn') || get('headingAr'),
        subtitleAr: get('subheadingAr'),
        subtitleEn: get('subheadingEn') || get('subheadingAr'),
        ctaLabelAr: get('ctaLabelAr'),
        ctaLabelEn: get('ctaLabelEn'),
      },
    };
  }
  if ((page === 'brand' || page === 'build') && (upload || field.dataset.image))
    return { logo: upload ?? field.dataset.image };
  if (data.has('offerPrice'))
    return {
      focus: get('placement') === 'HERO' ? 'hero' : undefined,
      details: {
        title: get('titleAr') || get('titleEn'),
        image,
        lines: [
          get('descriptionAr') || get('descriptionEn'),
          get('offerPrice'),
          get('ctaLabelAr') || get('ctaLabelEn'),
          get('startsAt'),
          get('endsAt'),
          !data.getAll('isActive').includes('true') ? 'غير مفعّل · Inactive' : '',
        ].filter(Boolean),
      },
      offer: {
        key: get('key') || 'draft-offer',
        titleAr: get('titleAr'),
        titleEn: get('titleEn') || get('titleAr'),
        descriptionAr: text.descriptionAr,
        descriptionEn: text.descriptionEn,
        placement: get('placement') as 'FEATURED' | 'HERO' | 'BANNER' | 'SECTION',
        price: amount('offerPrice'),
        originalPrice: amount('originalPrice'),
        discountPercent: amount('discountPercent'),
        ctaLabelAr: get('ctaLabelAr'),
        ctaLabelEn: get('ctaLabelEn'),
        ...(get('imageMediaId') === 'keep' && !image ? {} : { image, imageSrcSet: undefined }),
      },
    };
  if ((row || data.has('itemCode') || data.has('section')) && data.has('price')) {
    const id = row?.dataset.dishRow ?? row?.dataset.quickItem ?? (get('itemCode') || 'draft-dish');
    return {
      hidden: get('availability') === 'HIDDEN',
      dish: {
        id,
        ...(data.has('nameAr') ? { ...text, isUnavailable: get('availability') === 'UNAVAILABLE' } : {}),
        ...(field.name === 'price' ? { sale: undefined } : {}),
        categoryId:
          get('categoryKey') ||
          (form ?? row)?.querySelector<HTMLOptionElement>('option[data-section]:checked')?.dataset.section,
        sectionName: get('newSection') || undefined,
        ...(upload ? { image: upload, imageSrcSet: undefined } : {}),
        price: amount('price') ?? 0,
        noPrice: amount('price') === undefined,
        ...(data.has('calories') ? { calories: amount('calories') } : {}),
      },
    };
  }
  const id =
    category?.dataset.previewCategory ??
    field.closest<HTMLElement>('[data-builder-section]')?.dataset.builderSection ??
    'draft-section';
  if (category?.dataset.sectionRow) {
    const key = category.dataset.sectionRow;
    const displayStyle = get('style:' + key);
    if (isSectionStyle(displayStyle))
      return { category: { id, displayStyle }, hidden: !data.has('show:' + key) };
  }
  if (category && data.has('displayStyle')) {
    const displayStyle = get('displayStyle');
    if (isSectionStyle(displayStyle))
      return {
        category: { id, displayStyle, deviceStyles: readDeviceSectionStyles(Object.fromEntries(data)) },
      };
  }
  if (category && data.has('position'))
    return {
      category: {
        id,
        sectionBanner: image
          ? {
              image,
              altAr: '',
              altEn: '',
              position: readSectionBannerPosition(get('position')),
            }
          : undefined,
      },
    };
  if (category && upload) return { category: { id, image: upload, imageSrcSet: undefined } };
  if (data.has('sectionAr')) return { category: { id, nameAr: get('sectionAr'), nameEn: get('sectionEn') } };
  if (
    (page === 'sections' || page === 'menus' || (page === 'build' && !data.has('slug'))) &&
    data.has('nameAr')
  ) {
    return { category: { id, ...text, image, imageSrcSet: undefined }, hidden: get('isActive') === 'false' };
  }
  if (page === 'build' && data.has('addressAr'))
    return {
      restaurant: {
        addressAr: get('addressAr'),
        addressEn: get('addressEn'),
        sloganAr: text.descriptionAr,
        sloganEn: text.descriptionEn,
      },
    };
  if (page === 'build' && data.has('menuText'))
    return { pasted: parseMenuText(get('menuText')).sections, focus: 'menu' };
  if (page === 'build' && data.has('phone'))
    return {
      restaurant: { phone: get('phone'), phoneFormatted: get('phone'), whatsappNumber: get('whatsapp') },
      focus: 'location',
    };
  if (data.has('slug') && data.has('nameAr'))
    return {
      restaurant: {
        nameAr: text.nameAr,
        nameEn: text.nameEn || text.nameAr,
        currency: get('currency'),
        addressAr: get('addressAr'),
        addressEn: get('addressEn'),
        sloganAr: text.descriptionAr,
        sloganEn: text.descriptionEn,
        phone: get('phone'),
        phoneFormatted: get('phone'),
        whatsappNumber: get('whatsapp'),
      },
    };
}
