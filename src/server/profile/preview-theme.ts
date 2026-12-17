import { resolveDesign } from '@/menu-studio/resolve';
import { isKnownTheme } from '@/menu-studio/themes';
import type { PublicProfile } from './types';
import { STOREFRONT_PRESETS } from '@/templates/street-food/sabah/storefront-presets';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

/**
 * Apply a presentation-only override to a staff preview.
 *
 * Returning a new read model, instead of updating MenuDesign, is the safety
 * boundary behind "Preview": the operator can browse freely and discard the
 * choice without changing content, versions or the permanent QR destination.
 *
 * Only the theme and its layout are replaced. The typography, photography
 * style and density the operator has already chosen are carried over from the
 * stored row, because the question the preview answers is "what will my menu
 * look like in this theme", not "what does this theme look like with my
 * choices discarded". Resolution then falls back to the *new* theme for every
 * setting the operator has left on its default, so switching theme still
 * changes the fonts they never picked.
 */
export function withPreviewTheme(
  profile: PublicProfile,
  themeKey: string | null,
  layoutKey: string | null,
): PublicProfile {
  if (!themeKey || !isKnownTheme(themeKey, layoutKey ?? undefined)) return profile;

  return {
    ...profile,
    menus: profile.menus.map((menu) => ({
      ...menu,
      design: resolveDesign({
        ...menu.designOverrides,
        themeKey,
        layoutKey: layoutKey ?? 'a',
      }),
    })),
  };
}

/** A storefront recommendation is a rendering override, not a draft write. */
export function withPreviewStorefront(profile: PublicProfile, preset: string | null, recommended: string | null): PublicProfile {
  if (!STOREFRONT_PRESETS.some((entry) => entry.key === preset)) return profile;
  const current = readStorefrontConfig(profile.brand.storefrontConfig);
  return {
    ...profile,
    brand: {
      ...profile.brand,
      storefrontConfig: { ...current, preset, usePresetLayout: recommended === null ? current.usePresetLayout : recommended === '1' },
    },
  };
}
