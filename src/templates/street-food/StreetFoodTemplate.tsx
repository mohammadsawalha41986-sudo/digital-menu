import DraftMenu from './DraftMenu';
import SabahApp from './sabah/SabahApp';
import { resolveStorefrontPreset } from './sabah/storefront-presets';
import { readStorefrontConfig } from './sabah/storefront-config';
import { profileToSabah } from './profile-to-sabah';
import { renderQr } from '@/server/qr/service';
import { menuTone } from '@/design/brand';
import type { PublicProfile } from '@/server/profile/types';
import type { Locale } from '@/i18n/config';
import type { TemplateRenderProps } from '../types';

/** The template's variants are its dish photo layouts. */
const IMAGE_LAYOUTS: Record<string, 'grid' | 'list' | 'large'> = { a: 'grid', b: 'list', c: 'large' };

/**
 * STREET FOOD — the Sabah El Lail reference app, hoisted into the templates
 * registry so it serves any restaurant whose `templateKey` is set to it.
 *
 * Composition: photo-led hero slides, a category chip rail with icons, a
 * photo-card grid with search and filters, an item customize sheet, a cart
 * drawer with WhatsApp handover, location with an embedded map, QR and
 * calories modals, and a decorated footer.
 *
 * Every restaurant-specific value (name, phone, WhatsApp number, logo,
 * address, dishes, hero slides, QR code) comes from the profile through
 * `profileToSabah`; none is read from the reference fixture.
 */
export function StreetFoodTemplate({ profile, locale, preview }: TemplateRenderProps) {
  return <StreetFoodWithQr profile={profile} locale={locale} preview={preview} />;
}

async function StreetFoodWithQr({ profile, locale, preview }: { profile: PublicProfile; locale: Locale; preview?: boolean }) {
  const storefrontConfig = readStorefrontConfig(profile.brand.storefrontConfig);
  const { restaurantInfo, menuCategories, menuItems, logoUrl, welcome, slides, offers, heroIntervalMs, offersSort, offersRefreshAt } =
    profileToSabah(profile, !!preview || !!storefrontConfig.sectionPlan);

  // The QR encodes the permanent `/m/{publicId}` destination — the same one
  // printed on the restaurant's tables. A failure here must not take the menu
  // down, so the modal simply shows no code.
  const qrDataUri = await renderQr({ publicId: profile.publicId, sizePx: 300 })
    .then((qr) => `data:image/svg+xml;utf8,${encodeURIComponent(qr.svg)}`)
    .catch(() => null);

  if (storefrontConfig.sectionPlan) {
    const codes = new Set(menuItems.map(item=>item.id));
    const groups = new Set(menuCategories.map(cat=>cat.planKey));
    storefrontConfig.sectionPlan = storefrontConfig.sectionPlan
      .filter(row=>row.id.startsWith('auto:') || groups.has(row.id))
      .map(row=>({...row,dishes:row.dishes?.filter(code=>codes.has(code)) ?? null}));
  }
  const Menu = preview ? DraftMenu : SabahApp;
  const preset = resolveStorefrontPreset(storefrontConfig.preset);
  return (
    <Menu
      restaurantInfo={restaurantInfo}
      menuCategories={menuCategories}
      menuItems={menuItems}
      logoUrl={logoUrl}
      welcome={welcome}
      slides={slides}
      qrDataUri={qrDataUri}
      imageLayout={storefrontConfig.usePresetLayout && preset.key !== 'classic' ? preset.layout : IMAGE_LAYOUTS[profile.variantKey] ?? 'grid'}
      initialLang={locale}
      publicId={profile.publicId}
      preview={preview}
      branchKey={profile.activeBranchKey ?? undefined}
      branches={profile.branches.map(({ key, nameAr, nameEn, directOrdering }) => ({ key, nameAr, nameEn, directOrdering }))}
      menuKey={profile.activeMenuKey ?? undefined}
      categoryPage={profile.storefrontCategory}
      itemPage={profile.storefrontItem}
      offers={offers}
      loyalty={profile.loyalty}
      sectionOrder={storefrontConfig.pageSectionOrder ?? profile.brand.sectionOrder}
      offersInsideMenu={profile.brand.offersInsideMenu ?? true}
      storefrontConfig={storefrontConfig}
      heroEffect={profile.brand.heroEffect}
      heroIntervalMs={heroIntervalMs}
      offersSort={offersSort}
      offersRefreshAt={offersRefreshAt}
      dishEffect={profile.brand.dishEffect}
      backgroundStyle={profile.brand.backgroundStyle}
      tone={menuTone(profile.brand)}
      imageShape={(['landscape', 'square', 'portrait'] as const).find((shape) => shape === profile.brand.imageShape) ?? 'landscape'}
      customColors={{
        page: Boolean(profile.brand.menuPage),
        card: Boolean(profile.brand.menuCard),
        price: Boolean(profile.brand.menuPrice),
      }}
      brandColors={{
        colorPrimary: profile.brand.colorPrimary,
        colorAccent: profile.brand.colorAccent,
      }}
      deliveryChannels={profile.deliveryChannels ?? []}
    />
  );
}
