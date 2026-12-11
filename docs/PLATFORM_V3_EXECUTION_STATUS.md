# Digital Menu Platform V3

The baseline release is `f230753`. Railway's current production trigger is the development branch, so this work is kept local until the Platform V3 release gate is met.

| Requirement | Implementation and outstanding verification |
| --- | --- |
| Shared platform | Responsive category directory, separate catalogue routes, storefront settings, channels and loyalty no longer require the Asad public ID. Asad-specific identity and curated collections still use that identity. Equivalent storefront services, ordering and configuration across every restaurant require more work and production inventory access. |
| Restaurants | The restaurant directory supports name and status filters, category counts, branch and preview links, QR, archive/restore and duplication. Platform administrators retain the existing authority to create new tenants. |
| Branches | Branch creation supports the shared menu or a transactional independent draft copy with its own branch route. The branch administration can edit contact details, publish/deactivate, download a branch QR and save a scoped base price or availability override. A dashboard-wide branch selector, branch-specific offers, channel overrides, media classification and delivery scope are open. |
| Duplication | Restaurant copy creates a new tenant, stable public ID, draft menus and optional draft branch. It maps category parents, item images and modifier groups, and can copy channel prices and inactive offers. It copies local asset bytes to independent keys and preserves external URL references, skips customer and order history, and uses a transaction plus a unique tenant slug to prevent duplicate copies. Independent branch copies still share modifier groups within the same tenant. |
| Categories | The existing sections workspace adds CRUD, protected deletion, archiving, parent selection, search/filter, sorting, bulk dish movement, a category-copy control, and cover selection and upload. Public pages hide inactive and archived sections. |
| Media and customer directory | Upload, preview, crop, zoom, focal point, search and linkage protection are implemented with the existing storage provider and WebP pipeline. Customer cards prefer the category cover and fall back to an available dish photo. The production Asad page previously rendered 15 cards with one category image. Full production asset inventory and storage configuration require Railway/database access. |
| Bulk operations and branch security | Existing tenant and branch checks are reused. Branch price and availability changes have before/after audit entries. The item manager supports fixed and percentage base-price previews with explicit confirmation. Multi-branch bulk scope and branch-specific workflows on every administration page remain open. |
| Data and release | Both migrations are additive. The application was tested against local PostgreSQL. Production deployment requires the platform acceptance criteria and access to verify the live data. |

## Verification evidence

- Production smoke before release work: `/api/health` returned application, database and storage up. The Asad public menu returned HTTP 200. HTTP HEAD returned 200 for all 60 distinct same-origin images linked from that menu. This was a public-surface audit. The production database and Railway storage settings were inaccessible from this environment.
- Local: TypeScript, ESLint, Prisma validation, a production build and both new migrations passed. The isolated PostgreSQL restore contained 49 applied migrations. Vitest passed 1,060 tests across 103 files against that restore.
- Playwright: the Asad journey verified RTL/LTR navigation, category creation, ordering, dish movement, a published image upload, visibility, checkout and channel-price isolation. Captures record 390, 800 and 1440 pixel layouts. Local HTTP smoke also found the new directory on DEM001 through DEM006 and DEM008.
- A newly uploaded image returned identical WebP bytes before and after restarting the local production server.
- The final bulk base-price panel calculates a preview server-side and verifies all selected row versions at approval time. The transaction records both price history and old/new values in the audit log. The bulk-price preview, confirm and revert browser journey passed on the final build. The full browser regression is tracked separately.
