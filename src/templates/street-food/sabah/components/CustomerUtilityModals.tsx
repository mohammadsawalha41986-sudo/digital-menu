'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  HelpCircle,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store,
  Truck,
  WifiOff,
  X,
} from 'lucide-react';
import type { PublicDeliveryChannel } from '@/server/profile/types';
import { currencyUnit, formatAmount } from '../money';
import type { MenuItem, RestaurantInfo } from '../data/menuData';
import type { Language } from '../types';

export type UtilitySheetTab = 'more' | 'favorites' | 'branches' | 'delivery' | 'privacy';

export function CustomerStatusBanners({
  isClosed,
  openingHoursText,
  lang,
}: {
  isClosed: boolean;
  openingHoursText?: string | null;
  lang: Language;
}) {
  const isAr = lang === 'ar';
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  if (!offline && !isClosed) return null;

  return (
    <div className="v5-status-banner space-y-2" role="note" aria-live="polite">
      {offline ? (
        <div
          className="v5-status-banner__box v5-status-banner__box--offline"
          role="alert"
          data-v5-offline-banner=""
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            {isAr
              ? 'لا يوجد اتصال بالإنترنت حالياً — يمكنك الاستمرار في تصفح المنيو المحمّل.'
              : 'You appear to be offline — you can continue browsing the loaded menu.'}
          </span>
        </div>
      ) : null}
      {isClosed ? (
        <div className="v5-status-banner__box v5-status-banner__box--closed" data-v5-closed-banner="">
          <span className="inline-flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            {isAr
              ? `المطعم مغلق حالياً${openingHoursText ? ` · ${openingHoursText}` : ''}`
              : `Currently closed${openingHoursText ? ` · ${openingHoursText}` : ''}`}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function DeliveryChannelsBar({
  channels,
  lang,
  cloudKitchenMode,
}: {
  channels: PublicDeliveryChannel[];
  lang: Language;
  cloudKitchenMode?: boolean;
}) {
  if (channels.length === 0) return null;
  const isAr = lang === 'ar';

  return (
    <section
      className="v5-delivery-strip"
      aria-label={isAr ? 'قنوات الطلب والتوصيل المعتمدة' : 'Official delivery channels'}
      data-v5-delivery-bar=""
    >
      <div className="v5-delivery-strip__inner">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold me-1">
          <Truck className="w-4 h-4" aria-hidden="true" />
          {cloudKitchenMode
            ? isAr
              ? 'اطلب التوصيل السريع عبر:'
              : 'Order delivery via:'
            : isAr
              ? 'متوفر أيضاً على تطبيقات التوصيل:'
              : 'Also available on delivery apps:'}
        </span>
        {channels.map((ch) => (
          <a
            key={ch.slug}
            href={ch.trackedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="v5-delivery-pill"
            style={{ background: ch.brandBg, color: ch.brandFg }}
            data-delivery-channel={ch.slug}
          >
            <span>{isAr ? ch.nameAr : ch.nameEn}</span>
            <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}

export function CustomerUtilityModal({
  openTab,
  onClose,
  onChangeTab,
  lang,
  publicId,
  restaurantInfo,
  branches,
  activeBranchKey,
  deliveryChannels,
  favoriteItems,
  favoritesEnabled,
  onToggleFavorite,
  onOpenDish,
  onOpenCalories,
  onOpenQr,
  cloudKitchenMode,
}: {
  openTab: UtilitySheetTab | null;
  onClose: () => void;
  onChangeTab: (tab: UtilitySheetTab) => void;
  lang: Language;
  publicId?: string;
  restaurantInfo: RestaurantInfo;
  branches?: { key: string; nameAr: string; nameEn: string | null; directOrdering?: boolean }[];
  activeBranchKey?: string;
  deliveryChannels: PublicDeliveryChannel[];
  favoriteItems: MenuItem[];
  favoritesEnabled: boolean;
  onToggleFavorite: (itemId: string) => void;
  onOpenDish: (item: MenuItem) => void;
  onOpenCalories: () => void;
  onOpenQr: () => void;
  cloudKitchenMode: boolean;
}) {
  if (!openTab) return null;
  const isAr = lang === 'ar';

  const tabs: { key: UtilitySheetTab; label: string; icon: React.ReactNode }[] = [
    { key: 'more', label: isAr ? 'المطعم والتواصل' : 'Info & Help', icon: <Info className="w-4 h-4" /> },
    ...(favoritesEnabled
      ? [{ key: 'favorites' as const, label: isAr ? `المفضلة (${favoriteItems.length})` : `Favorites (${favoriteItems.length})`, icon: <Heart className="w-4 h-4" /> }]
      : []),
    ...(branches && branches.length > 0 && !cloudKitchenMode
      ? [{ key: 'branches' as const, label: isAr ? 'الفروع' : 'Branches', icon: <Store className="w-4 h-4" /> }]
      : []),
    ...(deliveryChannels.length > 0
      ? [{ key: 'delivery' as const, label: isAr ? 'تطبيقات التوصيل' : 'Delivery', icon: <Truck className="w-4 h-4" /> }]
      : []),
    { key: 'privacy', label: isAr ? 'الخصوصية والشروط' : 'Privacy', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  const cleanPhone = restaurantInfo.phone?.replace(/[^\d+]/g, '');
  const cleanWa = restaurantInfo.whatsappNumber?.replace(/[^\d]/g, '');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'معلومات وخدمات المطعم' : 'Restaurant info & tools'}
      data-v5-utility-modal={openTab}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88dvh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col border shadow-2xl"
        style={{
          background: 'var(--brand-menu-card, #111613)',
          color: 'var(--v5-modal-ink, var(--brand-color-text, #f8fafc))',
          borderColor: 'var(--v5-border, #334155)',
        }}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b" style={{ borderColor: 'var(--v5-border, #334155)' }}>
          <h2 className="text-base font-black">
            {isAr ? restaurantInfo.nameAr : restaurantInfo.nameEn}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer"
            style={{ borderColor: 'var(--v5-border, #334155)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <nav className="flex gap-1.5 overflow-x-auto px-4 py-2.5 border-b hide-scrollbar" style={{ borderColor: 'var(--v5-border, #334155)' }}>
          {tabs.map((tab) => {
            const active = tab.key === openTab;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeTab(tab.key)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer border"
                style={{
                  background: active ? 'var(--brand-color-accent, #d9a438)' : 'transparent',
                  color: active ? 'var(--brand-color-on-accent, #0b203d)' : 'inherit',
                  borderColor: 'var(--v5-border, #334155)',
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-sm">
          {openTab === 'more' ? (
            <>
              {(restaurantInfo.addressAr || restaurantInfo.addressEn) && !cloudKitchenMode ? (
                <div className="p-3.5 rounded-2xl border flex items-start gap-3" style={{ borderColor: 'var(--v5-border, #334155)' }}>
                  <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--brand-color-accent, #d9a438)' }} />
                  <div>
                    <div className="font-extrabold">{isAr ? 'العنوان' : 'Address'}</div>
                    <p className="opacity-80 mt-0.5">{isAr ? restaurantInfo.addressAr : restaurantInfo.addressEn}</p>
                  </div>
                </div>
              ) : null}

              {restaurantInfo.openingHoursAr || restaurantInfo.openingHoursEn ? (
                <div className="p-3.5 rounded-2xl border flex items-start gap-3" style={{ borderColor: 'var(--v5-border, #334155)' }}>
                  <Clock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--brand-color-accent, #d9a438)' }} />
                  <div>
                    <div className="font-extrabold">{isAr ? 'ساعات العمل' : 'Opening Hours'}</div>
                    <p className="opacity-80 mt-0.5">{isAr ? restaurantInfo.openingHoursAr : restaurantInfo.openingHoursEn}</p>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {cleanWa ? (
                  <a
                    href={`https://wa.me/${cleanWa}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v5-btn flex items-center justify-center gap-2 py-3 px-4 font-extrabold bg-emerald-600 text-white"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{isAr ? 'تواصل عبر واتساب' : 'WhatsApp Support'}</span>
                  </a>
                ) : null}
                {cleanPhone ? (
                  <a
                    href={`tel:${cleanPhone}`}
                    className="v5-btn flex items-center justify-center gap-2 py-3 px-4 font-extrabold border"
                    style={{ borderColor: 'var(--v5-border, #334155)' }}
                  >
                    <Phone className="w-4 h-4" />
                    <span>{isAr ? 'اتصل بنا' : 'Call Us'}</span>
                  </a>
                ) : null}
                {restaurantInfo.googleMapsUrl && !cloudKitchenMode ? (
                  <a
                    href={restaurantInfo.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v5-btn flex items-center justify-center gap-2 py-3 px-4 font-extrabold border"
                    style={{ borderColor: 'var(--v5-border, #334155)' }}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>{isAr ? 'الموقع على خرائط Google' : 'Open in Google Maps'}</span>
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCalories();
                  }}
                  className="v5-btn flex items-center justify-center gap-2 py-3 px-4 font-extrabold border cursor-pointer"
                  style={{ borderColor: 'var(--v5-border, #334155)' }}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>{isAr ? 'دليل السعرات الحرارية' : 'Calories Guide'}</span>
                </button>
                {!cloudKitchenMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenQr();
                    }}
                    className="v5-btn flex items-center justify-center gap-2 py-3 px-4 font-extrabold border cursor-pointer sm:col-span-2"
                    style={{ borderColor: 'var(--v5-border, #334155)' }}
                  >
                    <span>{isAr ? 'عرض رمز QR للمنيو' : 'Show Menu QR Code'}</span>
                  </button>
                ) : null}
              </div>
            </>
          ) : null}

          {openTab === 'favorites' ? (
            favoriteItems.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <Heart className="w-10 h-10 mx-auto opacity-30" />
                <p className="font-extrabold">{isAr ? 'قائمة المفضلة فارغة' : 'No favorites yet'}</p>
                <p className="text-xs opacity-75">
                  {isAr
                    ? 'اضغط على أيقونة القلب على أي صنف لحفظه والعودة إليه بسرعة.'
                    : 'Tap the heart icon on any dish to save it here for quick access.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {favoriteItems.map((item) => {
                  const name = isAr ? item.nameAr : item.nameEn;
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl border"
                      style={{ borderColor: 'var(--v5-border, #334155)' }}
                    >
                      {item.image ? (
                        <img src={item.image} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDish(item);
                        }}
                        className="flex-1 min-w-0 text-start bg-transparent border-0 p-0 cursor-pointer"
                        style={{ color: 'inherit' }}
                      >
                        <div className="font-extrabold truncate">{name}</div>
                        <div className="sf-price text-xs font-black tabular-nums mt-0.5">
                          {formatAmount(item.price, restaurantInfo.currency)}{' '}
                          {currencyUnit(restaurantInfo.currency, isAr)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        aria-label={isAr ? 'إزالة من المفضلة' : 'Remove favorite'}
                        className="p-2 rounded-full text-rose-500 cursor-pointer"
                      >
                        <Heart className="w-4 h-4 fill-rose-500" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}

          {openTab === 'branches' && branches ? (
            <div className="space-y-2.5">
              <p className="text-xs opacity-75">
                {isAr ? 'اختر الفرع لعرض المنيو والأسعار والتوفر الخاص به:' : 'Choose a branch to view its menu & availability:'}
              </p>
              {branches.map((branch) => {
                const isActive = branch.key === activeBranchKey;
                const href = publicId ? `/m/${encodeURIComponent(publicId)}/b/${encodeURIComponent(branch.key)}?lang=${lang}` : '#';
                return (
                  <Link
                    key={branch.key}
                    href={href}
                    onClick={onClose}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border font-bold"
                    style={{
                      borderColor: isActive ? 'var(--brand-color-accent, #d9a438)' : 'var(--v5-border, #334155)',
                    }}
                  >
                    <span>{isAr ? branch.nameAr : branch.nameEn ?? branch.nameAr}</span>
                    {isActive ? (
                      <span
                        className="text-xs px-2.5 py-0.5 rounded-full font-extrabold"
                        style={{
                          background: 'var(--brand-color-accent, #d9a438)',
                          color: 'var(--brand-color-on-accent, #0b203d)',
                        }}
                      >
                        {isAr ? 'الفرع الحالي' : 'Selected'}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ) : null}

          {openTab === 'delivery' ? (
            <div className="space-y-2.5">
              <p className="text-xs opacity-75">
                {isAr
                  ? 'اطلب عبر تطبيقات التوصيل الرسمية المعتمدة لهذا المطعم:'
                  : 'Order through official delivery platforms configured for this restaurant:'}
              </p>
              {deliveryChannels.map((ch) => (
                <a
                  key={ch.slug}
                  href={ch.trackedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl font-extrabold"
                  style={{ background: ch.brandBg, color: ch.brandFg }}
                >
                  <span>{isAr ? ch.nameAr : ch.nameEn}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ))}
            </div>
          ) : null}

          {openTab === 'privacy' ? (
            <div className="space-y-3 leading-relaxed">
              <h3 className="font-extrabold text-base">
                {isAr ? 'الخصوصية وشروط الاستخدام' : 'Privacy & Terms of Use'}
              </h3>
              <p className="opacity-85">
                {isAr
                  ? 'تحفظ هذه القائمة تفضيلات اللغة وسلة الطلبات والمفضلة محلياً على جهازك فقط. عند تفعيل أدوات قياس الزيارات، تقتصر البيانات على التفاعل غير المالي ولا يتم إرسال أي بيانات مالية أو قيم طلبات إلى منصات الإعلانات.'
                  : 'This digital menu stores language, cart, and favorite selections locally on your device. When visit analytics are enabled, only non-financial browsing interactions are measured; no financial or purchase data is transmitted to advertising networks.'}
              </p>
              <p className="opacity-85">
                {isAr
                  ? 'الأسعار ومعلومات السعرات ومسببات الحساسية معروضة وفق ما اعتمده المطعم. يرجى إبلاغ فريق المطعم بأي حساسية غذائية قبل تأكيد الطلب.'
                  : 'Prices, calories, and allergen notes reflect the restaurant’s published menu. Please inform restaurant staff of any food allergies prior to ordering.'}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
