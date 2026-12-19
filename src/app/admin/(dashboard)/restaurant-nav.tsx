'use client';

import Link from 'next/link';
import { Eye, Layers3, Settings2, Store, Megaphone, ChartNoAxesCombined } from 'lucide-react';
import { usePathname } from 'next/navigation';
import './restaurant-nav.css';
import { useAdminLocale } from '../locale';

/**
 * The navigation every page of one restaurant shares: where you are (the
 * breadcrumb), one way back, and the main areas as tabs.
 *
 * It works from the path alone, so every page gets the same strip without each
 * page deciding its own back link. The hub is the restaurant's home; every
 * other page goes back to the hub, and the hub goes back to the list.
 */

const PAGE_LABELS: Record<string, string> = {
  compare: 'المعاينة والمقارنة · Preview & compare',
  manage: 'الأطباق · Dishes',
  delivery: 'التوصيل · Delivery',
  builder: 'الأطباق · Dishes',
  images: 'صور الأطباق · Photos',
  details: 'التفاصيل · Details',
  brand: 'العلامة · Brand',
  review: 'مراجعة ونشر · Review',
  qr: 'رمز QR · QR',
  share: 'الروابط · Links',
  analytics: 'الإحصائيات · Analytics',
  options: 'الخيارات · Options',
  upsell: 'الاقتراحات · Upsell',
  sections: 'الأقسام · Sections',
  design: 'التصميم · Design',
  banners: 'البنرات · Banners',
  discounts: 'الخصومات · Discounts',
  offers: 'العروض · Offers',
  hours: 'أوقات العمل · Hours',
  branches: 'الفروع · Branches',
  menus: 'القوائم · Menus',
  media: 'الوسائط · Media',
  files: 'الملفات · Files',
  history: 'السجل · History',
  health: 'الاكتمال · Health',
  data: 'استيراد وتصدير · Import / export',
  nutrition: 'السعرات · Calories',
  quick: 'وضع الخدمة · Service mode',
  studio: 'الاستوديو · Studio',
  template: 'القالب · Template',
  customers: 'العملاء والطلبات · Customers',
  orders: 'الطلبات · Orders',
  loyalty: 'الولاء · Loyalty',
  channels: 'منصات التوصيل · Channels',
  'channel-pricing': 'تسعير القنوات · Channel Pricing',
  marketing: 'التسويق والتتبع · Marketing',
};

interface Tab {
  key: string;
  label: string;
  href: string;
  /** True on the tab's own pages, including their sub-pages. */
  active: (path: string) => boolean;
}

function within(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

function tabsFor(id: string): Tab[] {
  const base = `/admin/businesses/${id}`;
  const build = `/admin/build/${id}`;
  return [
    { key: 'overview', label: 'الرئيسية · Overview', href: base, active: (p) => p === base },
    {
      key: 'dishes',
      label: 'الأطباق · Dishes',
      href: `${base}/manage`,
      active: (p) => within(p, `${base}/manage`) || within(p, `${build}/builder`) || within(p, `${build}/images`),
    },
    { key: 'photos', label: 'صور الأطباق · Photos', href: `${build}/images`, active: (p) => within(p, `${build}/images`) },
    { key: 'builder', label: 'محرر المنيو · Menu editor', href: `${build}/builder`, active: (p) => within(p, `${build}/builder`) },
    { key: 'options', label: 'الخيارات · Options', href: `${base}/options`, active: (p) => within(p, `${base}/options`) },
    { key: 'upsell', label: 'الاقتراحات · Upsell', href: `${base}/upsell`, active: (p) => within(p, `${base}/upsell`) },
    { key: 'delivery', label: 'التوصيل · Delivery', href: `${base}/delivery`, active: (p) => within(p, `${base}/delivery`) },
    { key: 'channels', label: 'منصات التوصيل · Channels', href: `${base}/channels`, active: (p) => within(p, `${base}/channels`) },
    { key: 'marketing', label: 'التسويق والتتبع · Marketing', href: `${base}/marketing`, active: (p) => within(p, `${base}/marketing`) },
    { key: 'sections', label: 'الأقسام · Sections', href: `${base}/sections`, active: (p) => within(p, `${base}/sections`) },
    { key: 'design', label: 'التصميم · Design', href: `${base}/design`, active: (p) => within(p, `${base}/design`) },
    { key: 'banners', label: 'البنرات · Banners', href: `${base}/banners`, active: (p) => within(p, `${base}/banners`) },
    { key: 'publish', label: 'النشر · Publish', href: `${build}/review`, active: (p) => within(p, `${build}/review`) },
    { key: 'qr', label: 'QR', href: `${base}/qr`, active: (p) => within(p, `${base}/qr`) },
    { key: 'analytics', label: 'الإحصائيات · Analytics', href: `${base}/analytics`, active: (p) => within(p, `${base}/analytics`) },
    { key: 'orders', label: 'الطلبات · Orders', href: `${base}/orders`, active: (p) => within(p, `${base}/orders`) },
    { key: 'customers', label: 'العملاء والطلبات · Customers', href: `${base}/customers`, active: (p) => within(p, `${base}/customers`) },
  ];
}

export function restaurantServiceGroups(businessId: string, asad: boolean) {
  const base = `/admin/businesses/${businessId}`;
  const allTabs = tabsFor(businessId);
  const extra = (key: string, label: string = PAGE_LABELS[key] ?? key): Tab => ({
    key, label, href: `${base}/${key}`, active: (path) => within(path, `${base}/${key}`),
  });
  const tabs = (...keys: string[]) => keys.map((key) => allTabs.find((tab) => tab.key === key) ?? extra(key));
  const groups = [
    { label: 'إدارة المنيو · Menu', icon: Layers3, tabs: tabs('dishes','builder','photos','sections','menus','options','upsell','nutrition','studio') },
    { label: 'التصميم · Appearance', icon: Settings2, tabs: tabs('design','compare','brand','template','banners','media','files') },
    { label: 'العروض والتسويق · Growth', icon: Megaphone, tabs: tabs('offers','discounts','marketing','analytics','qr','share','review','publish') },
    { label: 'تشغيل المطعم · Operations', icon: Store, tabs: tabs('branches','hours','delivery','channels','channel-pricing','quick','orders','customers',...(asad ? ['loyalty'] : [])) },
    { label: 'البيانات · Data', icon: ChartNoAxesCombined, tabs: tabs('history','health','data') },
  ];
  return { allTabs, groups, extra };
}

export function RestaurantNav({
  businessId,
  name,
  nameAr,
  live,
  asad = false,
}: {
  businessId: string;
  name: string;
  nameAr?: string;
  live: boolean;
  asad?: boolean;
}) {
  const pathname = usePathname();
  const base = `/admin/businesses/${businessId}`;
  const onHub = pathname === base;

  // The page within this restaurant: the first segment after the id, for both
  // the hub routes and the builder routes.
  const match = new RegExp(`^/admin/(?:businesses|build)/${businessId}(?:/([^/]+))?`).exec(pathname);
  const segment = match?.[1] ?? '';
  const pageLabel = PAGE_LABELS[segment] ?? segment;
  const { locale, t } = useAdminLocale();
  const displayName = locale === 'ar' ? nameAr || name : name;
  const { allTabs, groups, extra } = restaurantServiceGroups(businessId, asad);
  const primaryKeys = ['overview','dishes','sections','design','offers','analytics'];
  const primaryTabs = primaryKeys.map((key) => allTabs.find((tab) => tab.key === key) ?? extra(key));
  const tabLink = (tab: Tab) => <Link href={tab.href} className="rnav__tab" aria-current={tab.active(pathname) ? 'page' : undefined}>{t(tab.label)}</Link>;


  const back = onHub
    ? { href: '/admin/businesses', label: 'المطاعم · Restaurants' }
    : { href: base, label: 'المطعم · Restaurant' };

  return (
    <nav className="rnav" aria-label={t("Restaurant navigation")}>
      <div className="rnav__bar">
        <Link href={back.href} className="rnav__back">
          <span className="rnav__arrow" aria-hidden="true">
            ←
          </span>
          <span>{locale === 'en' ? `Back to ${t(back.label)}` : `رجوع إلى ${t(back.label)}`}</span>
        </Link>

        <nav aria-label={t("Breadcrumb")}>
        <ol className="rnav__crumbs">
          <li>
            <Link href="/admin/businesses">{t('المطاعم · Restaurants')}</Link>
          </li>
          <li>
            {onHub ? (
              <span aria-current="page">{displayName}</span>
            ) : (
              <Link href={base}>{displayName}</Link>
            )}
          </li>
          {onHub || !pageLabel ? null : <li aria-current="page">{t(pageLabel)}</li>}
        </ol>
        </nav>

        <span className="rnav__status" data-live={live ? 'yes' : 'no'}>
          {t(live ? 'منشور · Live' : 'غير منشور · Draft')}
        </span>
      </div>

      <div className="rnav__workspace">
        <div className="rnav__identity" dir="auto"><Store size={20} aria-hidden="true"/><strong>{displayName}</strong></div>
        <Link href={`${base}/compare`} className="admin__button rnav__preview" aria-current={segment === 'compare' ? 'page' : undefined}><Eye size={18} aria-hidden="true"/> {t('معاينة ومقارنة · Preview')}</Link>
      </div>
      <ul className="rnav__tabs">
        {primaryTabs.map((tab) => <li key={tab.key}>{tabLink(tab)}</li>)}
      </ul>
      <div className="rnav__groups">
        {groups.map(({ label, icon: Icon, tabs }) => {
          const secondary = tabs.filter(tab => !primaryKeys.includes(tab.key));
          const active = secondary.some(tab => tab.active(pathname));
          return <details key={label} className="rnav__group" open={active || undefined}>
            <summary><Icon size={16} aria-hidden="true"/>{t(label)}</summary>
            <ul>{secondary.map(tab => <li key={tab.key}>{tabLink(tab)}</li>)}</ul>
          </details>;
        })}
      </div>
      {segment && !['compare','design','studio','builder','review'].includes(segment) ? (
        <p className="rnav__save-note" role="note">{locale === 'en' ? 'Some tools save directly to the live menu. Use preview to check the appearance; drafts are available in Design Studio and tools that support them.' : 'تنبيه: بعض أدوات الإدارة تحفظ مباشرة في القائمة الحالية. استخدم المعاينة للتأكد من الشكل؛ الحفظ كمسودة متاح في استوديو التصميم والأدوات التي تدعمه.'}</p>
      ) : null}
    </nav>
  );
}
