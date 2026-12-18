import { describe, expect, it } from 'vitest';
import {
  getNorivaV5Theme,
  listNorivaV5Themes,
  NORIVA_V5_THEME_KEYS,
  norivaThemeCssVars,
} from '@/design/noriva-v5-themes';
import { contrastRatio } from '@/design/brand';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { buildMenuEngineeringReport } from '@/lib/menu-engineering';
import {
  isForbiddenFinancialEvent,
  NON_FINANCIAL_MARKETING_POLICY,
  sanitizeExternalMarketingPayload,
} from '@/lib/marketing-integrations';

describe('NORIVA V5 Design Engine — 10 Premium Themes', () => {
  it('registers all 10 distinct theme presets with valid WCAG AA contrast on chrome & badges', () => {
    const themes = listNorivaV5Themes();
    expect(themes).toHaveLength(10);
    expect(themes.map((t) => t.key)).toEqual([...NORIVA_V5_THEME_KEYS]);

    for (const theme of themes) {
      expect(getNorivaV5Theme(theme.key)).toEqual(theme);
      expect(contrastRatio(theme.chrome.headerFg, theme.chrome.headerBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.chrome.dockActiveFg, theme.chrome.dockActiveBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.chrome.badgeFg, theme.chrome.badgeBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.colorText, theme.colors.menuCard)).toBeGreaterThanOrEqual(4.5);

      const vars = norivaThemeCssVars(theme);
      expect(vars['--v5-header-bg']).toBe(theme.chrome.headerBg);
      expect(vars['--v5-dock-bg']).toBe(theme.chrome.dockBg);
    }
  });

  it('enables delivery-first cloudKitchenMode on cloud-kitchen-express and defaults legacy configs cleanly', () => {
    expect(getNorivaV5Theme('cloud-kitchen-express')?.layout.cloudKitchenMode).toBe(true);
    expect(getNorivaV5Theme('arabian-premium')?.layout.cloudKitchenMode).toBe(false);

    const legacy = readStorefrontConfig(null);
    expect(legacy.themePreset).toBe('classic');
    expect(legacy.cloudKitchenMode).toBe(false);
    expect(legacy.favoritesEnabled).toBe(true);
    expect(legacy.comboBuilderEnabled).toBe(true);

    const custom = readStorefrontConfig({
      themePreset: 'cinematic-dark',
      categoryStyle: 'tiles',
      cardStyle: 'bordered',
      buttonStyle: 'rounded',
      cloudKitchenMode: true,
    });
    expect(custom.themePreset).toBe('cinematic-dark');
    expect(custom.categoryStyle).toBe('tiles');
    expect(custom.cardStyle).toBe('bordered');
    expect(custom.buttonStyle).toBe('rounded');
    expect(custom.cloudKitchenMode).toBe(true);
  });
});

describe('NORIVA V5 §13 — Internal Menu Engineering Matrix', () => {
  it('classifies Stars, Plowhorses, Puzzles, and Dogs from real cost and order data', () => {
    const report = buildMenuEngineeringReport([
      {
        itemId: '1',
        code: 'A1',
        nameAr: 'دجاج بخاري',
        nameEn: 'Bukhari Chicken',
        categoryNameAr: 'الدجاج',
        priceMinor: 4000,
        costMinor: 1200, // margin 2800 (high)
        demandCount: 60, // high
        demandBasis: 'orders',
      },
      {
        itemId: '2',
        code: 'A2',
        nameAr: 'شاورما عربي',
        nameEn: 'Shawarma',
        categoryNameAr: 'الشاورما',
        priceMinor: 2000,
        costMinor: 1400, // margin 600 (low)
        demandCount: 55, // high
        demandBasis: 'orders',
      },
      {
        itemId: '3',
        code: 'A3',
        nameAr: 'مقلوبة لحم فاخرة',
        nameEn: 'Lamb Maqluba',
        categoryNameAr: 'الأرز',
        priceMinor: 6500,
        costMinor: 2500, // margin 4000 (high)
        demandCount: 5, // low
        demandBasis: 'orders',
      },
      {
        itemId: '4',
        code: 'A4',
        nameAr: 'طبق جانبي منخفض',
        nameEn: 'Low Side',
        categoryNameAr: 'المقبلات',
        priceMinor: 1000,
        costMinor: 700, // margin 300 (low)
        demandCount: 2, // low
        demandBasis: 'orders',
      },
      {
        itemId: '5',
        code: 'A5',
        nameAr: 'صنف بدون تكلفة',
        nameEn: 'No Cost Item',
        categoryNameAr: 'المقبلات',
        priceMinor: 1500,
        costMinor: null,
        demandCount: 10,
        demandBasis: 'orders',
      },
    ]);

    expect(report.summary.stars).toBe(1);
    expect(report.summary.plowhorses).toBe(1);
    expect(report.summary.puzzles).toBe(1);
    expect(report.summary.dogs).toBe(1);
    expect(report.summary.unclassifiedItems).toBe(1);

    const byCode = Object.fromEntries(report.items.map((i) => [i.code, i.quadrant]));
    expect(byCode).toEqual({
      A1: 'STAR',
      A2: 'PLOWHORSE',
      A3: 'PUZZLE',
      A4: 'DOG',
      A5: 'UNCLASSIFIED',
    });
  });
});

describe('NORIVA V5 §16 — Non-Financial Marketing Privacy Guard', () => {
  it('blocks purchase, revenue, order value, and ROAS fields from external ad payloads', () => {
    expect(NON_FINANCIAL_MARKETING_POLICY.allowPurchaseEvents).toBe(false);
    expect(NON_FINANCIAL_MARKETING_POLICY.allowRevenueExport).toBe(false);
    expect(NON_FINANCIAL_MARKETING_POLICY.allowRoasTransmission).toBe(false);

    expect(isForbiddenFinancialEvent('Purchase')).toBe(true);
    expect(isForbiddenFinancialEvent('CompletePayment')).toBe(true);
    expect(isForbiddenFinancialEvent('roas')).toBe(true);
    expect(isForbiddenFinancialEvent('item_view')).toBe(false);

    const sanitized = sanitizeExternalMarketingPayload({
      event: 'item_view',
      locale: 'ar',
      category: 'chicken',
      value: 145,
      revenue: 14500,
      currency: 'SAR',
      transaction_id: 'ORD-123',
      roas: 4.5,
      itemPrice: 37,
      marginMinor: 1200,
    });

    expect(sanitized).toEqual({
      event: 'item_view',
      locale: 'ar',
      category: 'chicken',
    });
  });
});
