# Asad Digital Menu V3 · Existing features inventory

Baseline for the storefront upgrade is `2cede5f` on `feat/asad-digital-menu-v2`, PR #12. This inventory was taken from the repository, Prisma models and isolated test paths. Production data and admin access were not used to infer capabilities.

| Area | Existing implementation |
| --- | --- |
| Public menu | Permanent `/m/{publicId}`, branch and named-menu views, QR kits and links, print, display, embed, PWA install, Arabic/English locale, offers, location, contacts and catering enquiries. |
| Catalogue | Restaurant, branch, menu, section, item, availability, nutrition, allergens, reusable modifiers, upsells, branch overrides, draft and publish, history/restore, import/export and audit. |
| Media and identity | Stored restaurant logos and food images, focal point and alt text, responsive derivatives and WebP, deduplication, bulk uploads, banner and design tools, preview. |
| Customer orders | Restaurant-scoped cart, WhatsApp ordering, location-based delivery bands, structured quote and server-priced order recording, manager fulfillment and private status tracking. |
| Staff and reporting | Staff sign-in, tenant and branch grants, audit, order management, customer opt-in, analytics, confirmed order reporting and Asad loyalty accrual and redemption. |
| Channel catalogue | Independent base and channel prices, availability, fees, commissions, tax on fees, margin, CSV exports, audit and channel price history, plus private pricing for unpublished Classics drafts. |

The reference URL returned HTTP 403 to the environment's trusted HTTP client. Chromium attempts at phone and desktop widths produced certificate errors and the managed browser could not load its requirements. The competitor's actual flow remains unverified. No competitor assets are used in the upgrade.

## V3 execution matrix

| Requirement | Status | Implementation and remaining work |
| --- | --- | --- |
| Baseline inventory | COMPLETED & VERIFIED | Existing public routes, administrative surfaces, data models and V2 order, loyalty and channel workflows inventoried before V3 source edits. |
| Reference review | BLOCKED | Both viewport attempts failed at the reference host. The existing public Asad URL returned HTTP 200, but the browser could not establish a trusted connection for visual inspection. |
| Brand and homepage | PARTIALLY IMPLEMENTED | Asad palette and responsive category tile grid in `asad.css`, original stored restaurant identity and media, and persisted homepage options. The directory leads the catalogue, and the new-items section uses the existing item designation and has its own admin switch. The Banners admin page and guided editor share stored campaign start/end dates, bilingual CTAs, ordering and original photos. Tenant viewers have read-only access and editors can save campaigns. Dedicated catalogue destination pickers remain open. |
| Category and product navigation | PARTIALLY IMPLEMENTED | Public routes under `/m/[publicId]/category` and `/m/[publicId]/item` use the existing published profile and branch filters. Product details reuse existing option, modifier, price and upsell logic. Category photos appear when provided. Category sorting by menu order, name and price is implemented. Browser Back returned to the category. Tiles, the category rail and the footer link to the published categories. Exact scroll restoration remains open. |
| Cards and food photography | PARTIALLY IMPLEMENTED | Customer cards and details use persisted food assets, responsive image sources and focal data. Product cards link to independent detail pages and keep the quick order control. Original-image crop and preview acceptance remains open. |
| Existing services and sales channels | PARTIALLY IMPLEMENTED | Permanent menu entry points, WhatsApp, QR, cart, channel isolation, pricing and admin flows remain in place. See the V2 matrix for release-wide coverage. |
| Mobile navigation | PARTIALLY IMPLEMENTED | Home, menu, cart and applicable offers link from the new routes using the existing safe-area dock. The header exposes a bilingual branch selector when branches are configured, with a persisted admin visibility switch. The expanded service menu remains open. |
| Search and locale | PARTIALLY IMPLEMENTED | Existing Arabic spelling normalization now covers stored ingredients and category names. Product links come from the scoped published catalogue. Language switching keeps the detail path. Browser checks confirmed diacritic-tolerant Arabic ingredient search and that a hidden draft stays out of search and direct links. |
| Admin controls | PARTIALLY IMPLEMENTED | Uses the existing published brand, media, item and storefront settings. The public menu honors stored page and price colors, including a dark page. Production visual acceptance and additional layout controls remain open. |

## Verification on isolated PostgreSQL

- The storefront routes and branch selector require no new schema. The banner campaign adds migration `20261210130000_hero_banner_schedule`, which was applied to an isolated seeded restore. The pre- and post-migration databases matched at 10 restaurants, 137 menu items, 175 media records and the same aggregate base price. Prisma reported all 46 migrations applied.
- ESLint, TypeScript and the optimized production build passed. Vitest passed all 1,054 tests in 103 files.
- The production-browser storefront journey verified the English category, ingredient search, the Arabic product page and cart, browser Back, a published named menu, an inactive route target, branch-hidden items, base-price independence, server quotes, fulfillment, private tracking and loyalty. The desktop and mobile screenshots come from the isolated fixture, which has no licensed restaurant media.
- The navigation follow-up passed ESLint, TypeScript, the build, the 1,054-test suite and all three focused production-browser scenarios. Category sorting and both directions of branch selection were verified, including the persisted admin switch. The preceding 23-case management and storefront run had 22 passing cases and one existing mobile layout skip.
- The campaign and standalone Banners builds passed ESLint, TypeScript, 1,055 Vitest cases and 18 production-browser cases each. The combined merchandising and management sweep passed 37 Playwright cases with one pre-existing mobile skip. Integration checks verified future, expired and active campaigns and rejected invalid dates. The browser verified date persistence and published product view recording.
- Hosted CI passed both jobs on `ae6d735` and `d8b0e81`, and both jobs on `3a263a2` and the live branch head `1edcb2b`. The comparative visual review and approval of the release on live restaurant media remain open.

## Campaign rollback

The migration adds two nullable columns and a check constraint. After confirming database compatibility on staging, rolling back to the verified navigation release `d8b0e81` leaves the additive columns in place. Scheduled visibility is only enforced in versions that read them. Confirm active campaign visibility before switching versions. For a database recovery, restore the pre-migration backup into a separate schema or instance and verify counts and public menu behavior before redirecting traffic. Production backups and the production media restore remain release prerequisites.

## Linked production deployment

The existing Railway GitHub integration automatically deployed pushes from the PR branch to `Digital Menu / production`. The latest observed deployment succeeded for `1edcb2b`, deployment `8442242254`. The public menu and V3 category route returned HTTP 200. The production health endpoint reported application, database and storage up. No merge or direct Railway command was used. Branch pushes were paused when the production connection was confirmed. The standalone Banners route and category rail improvements are committed locally at `67fd0f0`. The analytics follow-up at `5f012aa` adds a period-level order-to-visit ratio and identifies customers with a confirmed order in the reporting window and an earlier confirmed order.

Restoring a release requires separate production authorization. Before selecting a prior Railway deployment, confirm the last pre-change active image (deployment `7568438079` is a successful earlier candidate), verify schema compatibility and preserve the current production database and original media. A database restore is a separate operation and was rehearsed only in isolated PostgreSQL.

Migration `20261210131000_delivery_zone_names` is a local, additive change. A fresh restore was upgraded and a populated legacy band retained its distance and fee. Before any authorized release, verify that a prior build can read the additive schema. An older delivery editor may replace named rows with unnamed rows when saving settings.

## Final local verification

The 240-case Playwright run on `5f012aa` passed 237 cases on the first attempt, passed two on retry and retained the existing desktop-layout skip in the mobile project. The follow-up made category buttons wait for hydration and ran Link Health checks sharing a rate-limit key sequentially. The updated production build then passed all 14 focused browser cases, including both previously flaky flows, both delivery tests and the Asad storefront. ESLint, TypeScript and all 1,056 Vitest tests passed on the final local code. GitHub's two full checks passed on the live remote head `1edcb2b`. All later local commits are held while production auto-deployment remains attached.

## Production isolation follow-up

GitHub recorded Railway deployment 8442242254 against the feature head `1edcb2b`, rather than against the PR base `claude/digital-menu-production-oih46i`. The repository's Railway file sets build, health and retry behavior. The production service's GitHub source branch and deployment controls are held in Railway.

On this continuation, GitHub reported the PR base unprotected and an empty ruleset list. The attempted exact-branch protection update returned HTTP 403 from the GitHub integration. The GitHub credential needs repository **Administration: write** for that branch. Use the existing successful GitHub Actions **verify** check, require an up-to-date PR and at least one independent approval, and disable force pushes and branch deletion. Confirm the source branch in Railway before treating the PR base as the production deployment source.

The Cloud instance supplies no Railway credential. Railway access must support editing the existing production service's GitHub source/automatic deployment settings, creating a separate staging environment and PostgreSQL service, configuring service variables and domains, and reading deployment history. A production backup also requires authorized database and media access. Keep the existing live deployment active while isolating the GitHub connection. Before authorizing a release, verify that a staging GitHub change can only reach staging, that staging PostgreSQL and media are independent, and that production requires a reviewed, passing release. Record the live deployment and verify migration compatibility before any rollback.

An isolated local PostgreSQL backup was restored to `asad_resume_staging` with 13 restaurants, 167 menu items, 178 media records and 47 completed migrations on both sides. This verifies database recovery for the local test data. Hosted staging and the production backup require the corresponding Railway and storage permissions.


## Resume acceptance matrix

| Area | Current scope | Evidence |
| --- | --- | --- |
| P0 Railway | Production remains on deployment 8442242254 for `1edcb2b`. Staging, production connection controls and hosted backups remain blocked. | GitHub deployment metadata and a healthy public application/database/storage response. Branch-protection write returned HTTP 403. |
| Isolated database | Verified local backup and restore; 47 migrations applied. | PostgreSQL source and restored counts matched. |
| Storefront media | Original sources and their responsive URLs are retained. Asad catalogue cards and dish photos now use square frames with the whole image in view. | Asad rendering rules and browser storefront tests. The explicit Chromium attempt to the reference URL stopped at a certificate error. |
| Sales channels | Existing nine channels. Version-checked bulk edits and CSV/XLSX imports for configured listings. Public catalogue in both formats. | Asad PostgreSQL integration and browser export/import tests. Partner-specific layouts require the partner specifications. |
| Current draft list | Five bilingual draft definitions revised without deleting or editing existing menu items. | Asad PostgreSQL integration checks the exact five names and unpublished, unpriced state. |
| Staging review | Isolated build and QA database available locally. A hosted URL remains blocked. | The verified Cloud instance exposes SSH only and has no HTTP preview portal or forwarding tool. |

The resumed browser case verified a CSV catalogue and an XLSX catalogue with the public-field allowlist, then a bulk update, CSV price and availability import, and XLSX re-import in the same channel. It checked price history and the unchanged base-menu price. File downloads use browser download links so downloading XLSX cannot change the action submission URL. Browser captures cover 15 existing admin workspaces at mobile and desktop widths. Storefront and Asad channel screenshots are separate captures from the Asad test fixture.

### Verified continuation build

Application commit `2d03cbb` passed ESLint, TypeScript, Production Build, Prisma validation, and 1,056 Vitest cases in 103 files with PostgreSQL required. The complete Playwright run passed 239 cases, with the existing desktop-only layout case skipped by the mobile project. The final browser run included Arabic RTL, English LTR, desktop and mobile saves, tenant boundary tests, pricing isolation and the new bulk, CSV and XLSX journey.

All 47 migrations also deployed on an empty isolated PostgreSQL database. A separate test-media archive restored 561 files with identical SHA-256 manifests. The local review instance on port 3000 uses the restored database and a separate restored media path. The app health check passed, and a restored WebP response matched its source bytes. A Cloud HTTP Preview on port 3000 would provide an owner-only review link once the environment owner enables that portal. Railway staging and production backups still need the production project and database permissions above.
