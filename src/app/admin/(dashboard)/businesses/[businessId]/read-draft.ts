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
    const photo = document.querySelector<HTMLImageElement>(
      '[data-media="' + CSS.escape(get('mediaId')) + '"] img',
    )?.src;
    if (get('targetType') === 'business-logo' && photo) return { logo: photo };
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
        categoryId:
          get('categoryKey') ||
          form?.querySelector<HTMLOptionElement>('option[data-section]:checked')?.dataset.section,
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
  if (data.has('slug') && data.has('nameAr'))
    return {
      restaurant: {
        nameAr: text.nameAr,
        nameEn: text.nameEn || text.nameAr,
        sloganAr: text.descriptionAr,
        sloganEn: text.descriptionEn,
        phone: get('phone'),
        phoneFormatted: get('phone'),
        whatsappNumber: get('whatsapp'),
      },
    };
}
