import { describe, expect, it } from 'vitest';
import { STOREFRONT_PRESETS, resolveStorefrontPreset } from '@/templates/street-food/sabah/storefront-presets';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

describe('restaurant visual presets', () => {
  it('preserves the existing layout for old or malformed config', () => {
    for (const value of [null, [], {}, { preset: 'unknown', usePresetLayout: 'yes' }]) {
      expect(readStorefrontConfig(value)).toMatchObject({ preset: 'classic', usePresetLayout: false });
    }
  });
  it('offers seven opt-in validated choices without changing unrelated controls', () => {
    expect(STOREFRONT_PRESETS).toHaveLength(8);
    expect(new Set(STOREFRONT_PRESETS.map(p => p.key)).size).toBe(8);
    for (const preset of STOREFRONT_PRESETS) {
      expect(resolveStorefrontPreset(preset.key)).toEqual(preset);
      expect(readStorefrontConfig({ preset: preset.key, usePresetLayout: true, catering: false }))
        .toMatchObject({ preset: preset.key, usePresetLayout: true, catering: false });
    }
  });
});
