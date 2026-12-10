# ASAD DIGITAL MENU V2 — FULL EXECUTION ORDER

Repository `digital-menu` · Branch `feat/asad-digital-menu-v2` · Pull request #12

تعامل بصفتك Senior Full-Stack Developer, UI/UX Designer, Database Architect and Restaurant E-Commerce Specialist.
نفّذ جميع المتطلبات فعليًا، واستكمل المشروع الحالي دون إعادة بنائه من الصفر.
See [execution status](ASAD_V2_EXECUTION_STATUS.md) for verification and blockers.

## Phase 1 — Closing Current Issues

- [x] Fix desktop Concurrent Save conflict UI layout in `manage.css` / `dish-drawer.tsx`.
- [ ] Verify `e2e/menu-manage.spec.ts` on mobile and desktop.
- [x] Fix UTF-8 Arabic filename ZIP header (`0x0314` Unix host byte) in `src/server/qr/zip.ts`.
- [x] Verify `tests/unit/zip.test.ts` with system `unzip`.
- [ ] Prevent lost edits on concurrent saves across dish edits, channel listings and draft updates.
- [x] Review Prisma schema and apply clean additive Database Migrations.
- [x] Test independence of sales channel prices from base public menu prices.
- [ ] Test multi-tenant restaurant and branch data isolation.
- [ ] Verify tax-on-fees, commissions, payment fees, delivery fees and contribution margin calculations.
- [ ] Test Arabic/English CSV and Excel exports/imports.
- [ ] Ensure internal costs and commissions never leak into external catalogues.

## Phase 2 — App-Grade Storefront & Admin-Controlled Homepage

- [ ] Premium restaurant application experience, mobile-first responsive design.
- [ ] Original Asad logo, Navy `#0B203D`, Blue `#174575`, Gold `#D5AA55`, Cairo typography.
- [ ] Hero cover, editable promotional banners, main category photo directory tiles.
- [ ] Best Sellers — الأكثر مبيعًا. Asad Classics — جديدنا، شعبيات أسد.
- [ ] Product cards with large real photos, badges, quick add/customize CTA and polished typography.
- [ ] Product Detail modal with modifiers, rice choices, sizes, extras, calories, allergens and upsell pairings.
- [ ] Improved navigation, search and filters. Fixed mobile bottom navigation dock.
- [ ] Order History and Order Tracking.
- [ ] All homepage elements controllable in Admin through `storefrontConfig` without code editing.

## Phase 3 — Image & Content Management Workspace

- [ ] Single and bulk image upload. Lightbox preview.
- [ ] Assign images to products, categories, offers and banners.
- [ ] Interactive image replacement, cropping and focal points.
- [ ] WebP compression preserving original imagery. No fake or AI-generated replacement images.
- [ ] Duplicate and missing image detection with inline resolution.
- [ ] Export imagery ZIP for delivery apps.
- [ ] Bulk edit names and descriptions, Arabic/English translations, calories and allergens.
- [ ] CSV/Excel catalogue import/export.
- [ ] `ItemContentDraft` with draft-to-publish workflow.

## Phase 4 — Advanced Promotion Engine & Coupons

- [ ] Percentage, fixed amount, special meal pricing, combo bundles, family and lunch offers.
- [ ] Day/hour scheduling, coupons, pickup and direct-order offers, minimum order thresholds.
- [ ] Automatic activation/deactivation, product/category/channel targeting and independent channel offers.
- [ ] Prevent stacking and double discounting.
- [ ] Server-side final price through `/api/checkout/quote` and `/api/orders`.
- [ ] Pre-publish profitability calculator, live customer preview and dedicated Offers & Coupons page.

## Phase 5 — Online Ordering & Fast Checkout

- [ ] Cart and checkout, rice, sizes, extras, modifiers, upsells and quantity controls.
- [ ] Coupons, branch pickup and pickup slots, direct delivery, named zones, GPS distance bands and delivery fees.
- [ ] Feast/Gathering pre-orders — الطلب المسبق للعزائم. Customer notes.
- [ ] Server-verified summary, system and WhatsApp confirmation, instant receipt.
- [ ] Order History — طلباتي, live status, one-tap Re-order — إعادة الطلب, and new order notifications.
- [ ] `SENT → CONFIRMED → PREPARING → READY → OUT_FOR_DELIVERY → COMPLETED` and validated `CANCELLED`.
- [ ] Honest payment adapter, activated only with real provider credentials. No fake interfaces or simulated successes.

## Phase 6 — 19 Independent Admin Pages

- [ ] Responsive sidebar with persistent restaurant and branch selection, RBAC and independent routes. All pages must be database-driven and protected by restaurant/branch permissions.

1. Dashboard — لوحة التحكم.
2. Menu Management — إدارة المنيو.
3. Products — المنتجات.
4. Categories — الأقسام.
5. Modifiers — الإضافات والخيارات.
6. Image Library — مكتبة الصور.
7. Banners — البنرات الإعلانية.
8. Offers & Coupons — العروض والكوبونات.
9. Online Sales Channels — قنوات البيع.
10. Channel Pricing — تسعير التطبيقات.
11. Orders — الطلبات.
12. Delivery Zones — مناطق التوصيل.
13. Corporate Catering — الشركات والولائم.
14. Customers — العملاء.
15. Loyalty — الولاء.
16. Analytics — التقارير والتحليلات.
17. Settings — الإعدادات.
18. Users & Permissions — المستخدمون والصلاحيات.
19. Audit Logs — سجل العمليات.

## Phase 7 — Online Sales Channels & Channel Pricing

- [ ] HungerStation, Keeta, Jahez, Ninja, The Chefz, ToYou, Website, WhatsApp and Direct Delivery.
- [ ] Independent price, availability, commission and offers for each channel.
- [ ] Payment fees, VAT on applicable fees, delivery fees, net revenue, contribution margin and cross-channel comparison.
- [ ] Bulk price/availability updates, category/channel filters, discount cost analysis, current versus suggested price, low-margin alerts.
- [ ] `ChannelPriceHistory`, partner-specific CSV/XLSX templates and file-based price imports.
- [ ] External exports must exclude internal costs and commissions. Channel prices must never modify the base public menu price.

## Phase 8 — Asad Classics: Five New Draft Dishes

1. الدجاج البخاري المقلي مع الأرز — Fried Bukhari Chicken with Rice.
2. السليق بالدجاج — Saleeg with Chicken.
3. الجريش الأحمر — Red Jareesh.
4. الجريش الأبيض — White Jareesh.
5. البروستد مع الأرز — Broasted Chicken with Rice.

- [ ] Each dish supports bilingual names and descriptions, category, rice, size, modifiers, editable image, cost, calories/allergens, base price and nine channel prices.
- [ ] Keep all five unpublished until management approval. Do not invent calories, costs, prices or product images.

## Phase 9 — Performance Analytics & Loyalty

- [ ] Database-driven menu visits, product views, confirmed orders, conversion, AOV, best sellers, offer and coupon performance, channel sales, contribution margin, returning customers, cancellations and period comparisons.
- [ ] Configurable loyalty accrual and rewards, points history, reward ledger and atomic single-use redemption.
- [ ] No fake analytics or hardcoded statistics.

## Phase 10 — Railway Readiness, QA & GitHub Push

- [ ] Verify Railway access and environment variables.
- [ ] Validate backup/restore on isolated local PostgreSQL. Review all migrations and document staging and rollback.
- [ ] Run full unit and integration tests, TypeScript, production build and Playwright.
- [ ] Verify desktop and mobile UI, capture screenshots of major pages, verify security, permissions and tenant isolation.
- [ ] Commit and push to `feat/asad-digital-menu-v2`, update PR #12 and deliver the requirements status matrix.
- [ ] Keep unverified changes off production.

## Mandatory execution rules

1. Start from the current implementation.
2. Review the repository and PR before modifying anything.
3. Do not rebuild the project from scratch.
4. Do not delete existing products, prices, photos or customer data.
5. Do not duplicate existing functionality.
6. No mock data, fake buttons or nonfunctional pages.
7. Every feature must connect to the real database and API.
8. Support Arabic RTL and English LTR.
9. Preserve the original Asad identity.
10. Verify financial calculations on the server.
11. Prevent concurrent save data loss.
12. Implement proper audit logs and permissions.
13. Do not stop after analysis, planning or design.
14. Continue implementing all unblocked requirements.
15. Document external blockers without stopping unrelated work.

Maintain this checklist and the execution status matrix with per-requirement states, files, verification, commits and remaining issues. After each phase, implement, test, fix, verify, commit, push, update this checklist and continue. Claim completion only after implementation and verification.
