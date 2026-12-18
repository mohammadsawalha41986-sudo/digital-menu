/**
 * Internal Menu Engineering Engine (Kasavana & Smith Matrix).
 *
 * Classifies menu items strictly for INTERNAL restaurant optimization:
 * - STAR      (High Popularity + High Contribution Margin)
 * - PLOWHORSE (High Popularity + Lower Contribution Margin)
 * - PUZZLE    (Lower Popularity + High Contribution Margin)
 * - DOG       (Lower Popularity + Lower Contribution Margin)
 * - UNCLASSIFIED (Missing real internal cost or demand data — never fabricated!)
 *
 * STRICT PRIVACY INVARIANT (§13 & §16):
 * This matrix is computed strictly server-side for authorized restaurant staff
 * and is NEVER exported to advertising platforms (Google, Meta, TikTok, etc.).
 */

export type MenuEngineeringQuadrant = 'STAR' | 'PLOWHORSE' | 'PUZZLE' | 'DOG' | 'UNCLASSIFIED';

export interface MenuEngineeringItemInput {
  itemId: string;
  code: string;
  nameAr: string;
  nameEn: string | null;
  categoryNameAr: string;
  priceMinor: number | null;
  costMinor: number | null;
  /** Internal confirmed order units (or item views when orders are 0, labeled explicitly). */
  demandCount: number;
  demandBasis: 'orders' | 'views' | 'none';
}

export interface MenuEngineeringItemResult extends MenuEngineeringItemInput {
  contributionMarginMinor: number | null;
  marginPercent: number | null;
  quadrant: MenuEngineeringQuadrant;
  actionAr: string;
  actionEn: string;
}

export interface MenuEngineeringReport {
  items: MenuEngineeringItemResult[];
  summary: {
    totalItems: number;
    classifiedItems: number;
    unclassifiedItems: number;
    stars: number;
    plowhorses: number;
    puzzles: number;
    dogs: number;
    avgMarginMinor: number | null;
    avgDemand: number | null;
    demandBasis: 'orders' | 'views' | 'none';
  };
}

const QUADRANT_GUIDANCE: Record<MenuEngineeringQuadrant, { ar: string; en: string }> = {
  STAR: {
    ar: 'نجم المنيو — حافظ على الجودة وأبرزه في أعلى القسم والبانرات.',
    en: 'Star — Protect quality and highlight at top of category & banners.',
  },
  PLOWHORSE: {
    ar: 'شائع بهامش أقل — اربطه بإضافات ومشروبات عالية الربحية (Cross-selling) أو راجع حجم الحصة.',
    en: 'Plowhorse — Pair with high-margin sides/drinks (cross-selling) or review portion cost.',
  },
  PUZZLE: {
    ar: 'ربحيته عالية لكن طلبه أقل — حسّن الصورة والوصف وأدرجه في "اختيارات الشيف".',
    en: 'Puzzle — Upgrade photography/description and feature in Chef’s Picks.',
  },
  DOG: {
    ar: 'طلب وهامش منخفضان — أعد تسعيره أو أدمجه ضمن كومبو أو أعد تقييم بقائه.',
    en: 'Dog — Re-engineer recipe/cost, bundle into combos, or consider simplifying menu.',
  },
  UNCLASSIFIED: {
    ar: 'بيانات غير مكتملة — أدخل التكلفة الفعلية للصنف وتوفّر بيانات الطلب/المشاهدات للتصنيف.',
    en: 'Incomplete data — Enter actual item cost and collect order/view history to classify.',
  },
};

export function buildMenuEngineeringReport(items: MenuEngineeringItemInput[]): MenuEngineeringReport {
  const hasOrders = items.some((i) => i.demandBasis === 'orders' && i.demandCount > 0);
  const hasViews = !hasOrders && items.some((i) => i.demandBasis === 'views' && i.demandCount > 0);
  const reportBasis: 'orders' | 'views' | 'none' = hasOrders ? 'orders' : hasViews ? 'views' : 'none';

  const withMargins = items.map((item) => {
    const validPricing =
      item.priceMinor !== null &&
      item.costMinor !== null &&
      item.priceMinor > 0 &&
      item.costMinor >= 0;
    const contributionMarginMinor = validPricing ? item.priceMinor! - item.costMinor! : null;
    const marginPercent =
      validPricing && contributionMarginMinor !== null
        ? Math.round((contributionMarginMinor / item.priceMinor!) * 1000) / 10
        : null;
    return { ...item, contributionMarginMinor, marginPercent };
  });

  const classifiable = withMargins.filter(
    (item) => item.contributionMarginMinor !== null && reportBasis !== 'none',
  );

  const avgMarginMinor =
    classifiable.length > 0
      ? Math.round(
          classifiable.reduce((sum, i) => sum + (i.contributionMarginMinor ?? 0), 0) /
            classifiable.length,
        )
      : null;

  // Classic 70% of average popularity threshold (Kasavana & Smith).
  const avgDemand =
    classifiable.length > 0
      ? classifiable.reduce((sum, i) => sum + i.demandCount, 0) / classifiable.length
      : null;
  const popularityThreshold = avgDemand !== null ? avgDemand * 0.7 : null;

  const results: MenuEngineeringItemResult[] = withMargins.map((item) => {
    let quadrant: MenuEngineeringQuadrant = 'UNCLASSIFIED';
    if (
      item.contributionMarginMinor !== null &&
      avgMarginMinor !== null &&
      popularityThreshold !== null
    ) {
      const highMargin = item.contributionMarginMinor >= avgMarginMinor;
      const highPop = item.demandCount >= popularityThreshold;
      if (highPop && highMargin) quadrant = 'STAR';
      else if (highPop && !highMargin) quadrant = 'PLOWHORSE';
      else if (!highPop && highMargin) quadrant = 'PUZZLE';
      else quadrant = 'DOG';
    }
    const guidance = QUADRANT_GUIDANCE[quadrant];
    return {
      ...item,
      quadrant,
      actionAr: guidance.ar,
      actionEn: guidance.en,
    };
  });

  const count = (q: MenuEngineeringQuadrant) => results.filter((r) => r.quadrant === q).length;

  return {
    items: results,
    summary: {
      totalItems: results.length,
      classifiedItems: classifiable.length,
      unclassifiedItems: results.length - classifiable.length,
      stars: count('STAR'),
      plowhorses: count('PLOWHORSE'),
      puzzles: count('PUZZLE'),
      dogs: count('DOG'),
      avgMarginMinor,
      avgDemand: avgDemand !== null ? Math.round(avgDemand * 10) / 10 : null,
      demandBasis: reportBasis,
    },
  };
}
