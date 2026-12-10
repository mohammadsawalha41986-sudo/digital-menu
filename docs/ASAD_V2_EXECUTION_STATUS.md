# Asad Digital Menu V2 — Execution Status

Branch `feat/asad-digital-menu-v2` · PR #12 · Baseline `5c3cb6c79956ec4e87ac375487b5283ee01f821d`

[Official execution checklist](ASAD_V2_EXECUTION_CHECKLIST.md)

## December 10 verification update

- Verified HTTP 200 from the npm registry and the official Prisma binary checksum endpoint. `npm ci` used the tracked lockfile, and the installed Prisma CLI generated Prisma Client 7.10.0. Certificate and artifact verification remained enabled.
- The official Prisma commands `db:validate`, `db:deploy` and `db:status` passed on the local PostgreSQL 16 instance. Prisma recorded all 39 migrations and reported the schema up to date.
- The channel pricing calculator now uses a tenant-scoped server action and the stored currency. The storefront E2E checks the settlement, commissions, tax, and margin and captures the two verified viewports when it runs.
- GitHub API read confirmed PR #12 is open. Its two recorded baseline CI runs failed. The complete local Vitest run passed all 1,048 tests in 103 files against the migrated database. Production Playwright verification is in progress. Backend and ZIP changes were pushed in `812587f` and reported on [PR #12](https://github.com/mohammadsawalha41986-sudo/digital-menu/pull/12#issuecomment-7579880706).

## Phase 1

| Requirement | Status | Files and verification | Remaining |
| --- | --- | --- | --- |
| Desktop concurrent-save layout | COMPLETED & VERIFIED | `manage/manage.css` and `manage/dish-drawer.tsx` put the alerts and resolution controls in the status row and give the scrollable editor a separate row. `e2e/menu-manage.spec.ts` asserts the resolution button intersects the viewport before the click. | Targeted conflict scenarios passed on mobile and desktop, including the in-viewport assertion and the resolution action. |
| Mobile and desktop Menu Management E2E | IN PROGRESS | Existing Playwright projects `manage-mobile` and `manage-desktop` cover this spec in sequence. | All nine applicable mobile cases passed on a restored database. The desktop drawer placement, autosave and conflict cases passed. The remaining desktop cases require the full verification run. |
| UTF-8 ZIP header and extraction | COMPLETED & VERIFIED | `src/server/qr/zip.ts` sets the Unix creator and regular file permissions. `tests/unit/zip.test.ts` passed all five tests with system `unzip`, including the Arabic filename. | Phase commit and push pending the verification gate. |
| Dish concurrent saves | PARTIALLY IMPLEMENTED | `src/server/menu-manage/service.ts` advances the optimistic version even for an update within the same millisecond. Existing integration and browser coverage identified. | Integration passed. The production browser conflict scenario passed on both viewport sizes. |
| Channel concurrent saves and audit trail | PARTIALLY IMPLEMENTED | `src/server/admin/channel-listings.ts` advances the version and records changes with the pricing write in one transaction. `tests/integration/asad-drafts.test.ts` covers two simultaneous saves and the resulting audit records. | The concurrent-write and audit assertions passed in PostgreSQL. The production storefront journey verified persistence and base-price isolation. The branch still needs the complete release gate. |
| Draft concurrent saves | PARTIALLY IMPLEMENTED | `src/server/admin/asad-drafts.ts` creates hidden classics with unique item codes and duplicate skipping. | A real PostgreSQL test confirms two concurrent edits through the existing dish editor preserve exactly one write and leave the draft hidden and unpriced. A separate content draft publication workflow remains part of Phase 3. |
| Prisma and additive migrations | COMPLETED & VERIFIED | Official Prisma CLI validated and deployed all 39 migration files on isolated PostgreSQL 16 and reported the schema up to date. No new migration in this patch. | Upgrade rehearsal against production-equivalent restored data remains part of release QA. |
| Independence of channel and base prices | COMPLETED & VERIFIED | Channel rows are separate from menu item rows. Integration test asserts a channel price change leaves the base price intact. | The full required database suite passed, including the assertion that the base price remains intact. |
| Restaurant and branch isolation | PARTIALLY IMPLEMENTED | Full database suite passed, including cross-restaurant branch modification denial and tenant-scoped channel writes. | Verify branch-level role coverage across the required new workflows. |
| Tax, commissions, payment fees, delivery fees and margin | PARTIALLY IMPLEMENTED | `src/lib/channel-pricing.ts` and the existing channel pricing unit tests ran; focused ZIP/Asad/pricing suite passed all nine tests. | Verify persisted inputs and calculations end to end. |
| Bilingual CSV/XLSX export/import | PARTIALLY IMPLEMENTED | Existing Excel tooling and Asad channel CSV route inspected. | Round-trip tests and partner XLSX workflows. |
| External catalogue confidentiality | PARTIALLY IMPLEMENTED | Asad CSV route selects customer-facing fields via an allowlist, omitting cost, commissions and margin. | Run browser and authorization tests. |

## Phases 2–10

| Phase | Status | Existing coverage and remaining work |
| --- | --- | --- |
| 2 · Storefront and homepage | PARTIALLY IMPLEMENTED | Existing Asad bilingual navigation, categories, cards, search and cart. Verify branding and mobile/desktop rendering. Complete admin-driven homepage configuration, the required merchandising sections and order history/tracking. |
| 3 · Images and content | PARTIALLY IMPLEMENTED | Existing media library, focal editor and import tooling. Verify complete media lifecycle, duplicate resolution, bulk content updates and `ItemContentDraft` workflow. |
| 4 · Promotions | PARTIALLY IMPLEMENTED | Existing offers workspace and APIs. Advanced coupons, rules, quote integration, preview and profitability remain unverified or missing. |
| 5 · Ordering | PARTIALLY IMPLEMENTED | Existing `/api/orders`, delivery configuration and customer orders. Reconcile fulfillment states and complete quotes, pickup slots, distance bands, receipts, history/re-order, notifications and real payment provider integration. Payment stays disabled pending credentials and verification. |
| 6 · 19 admin pages | PARTIALLY IMPLEMENTED | Existing independent pages include menu management, offers, media, analytics, delivery, channels and customers. Verify all 19 routes, persisted restaurant/branch selection and RBAC. |
| 7 · Channel pricing | PARTIALLY IMPLEMENTED | Existing nine-channel configuration, catalogue and CSV. Pricing calculations now run through a tenant-scoped server action; the browser verified settlement, fees, tax and contribution margin. Remaining work includes bulk operations, channel-specific promotions, price history, file imports and partner templates. |
| 8 · Five unpublished dishes | PARTIALLY IMPLEMENTED | Existing hidden draft creation. Verify all five records, configurable options, unpublished channel-price workflow and management approval. Product prices, costs, calories and images require approved inputs. |
| 9 · Analytics and loyalty | PARTIALLY IMPLEMENTED | Existing analytics model and dashboard. Required order/channel/revenue metrics and reward ledger with single-use redemption remain unverified or missing. |
| 10 · Railway, QA and delivery | BLOCKED | Official Prisma migration and local seeded backup/restore verified. Storefront browser journey and mobile/desktop fixture screenshots captured. Railway access, complete browser acceptance and staging validation remain. |

## Verification, backup and release

- Focused Vitest run: 9 passed across ZIP, Asad sections and channel pricing. Full required Vitest run after Prisma recovery: 1,048 tests passed in 103 files. TypeScript, ESLint and the production build passed for the backend changes. The 240-test local Playwright run found several long journeys exceeding their previous 30-second total test budget. Targeted reruns use a longer budget and retain the same assertions.
- The isolated database dump at `/tmp/asad-schema-backup.dump` restored into a second local PostgreSQL database using `pg_restore --exit-on-error`. Both databases had 38 tables and 113 indexes. The schema comparison matched after accounting for PostgreSQL's equivalent parenthesization of two check constraints. This was a schema rehearsal using a fresh, unseeded database. A second restore from the seeded development database preserved all 39 migration records and the same 35 menu items across the two reference businesses. Production data and media restore remain unverified.
- The environment draft contains dependency installation and isolated PostgreSQL startup instructions. Its currently configured unrestricted internet policy allowed the official Prisma checksum endpoint and the installed package to generate the client. Publication of the reusable environment is separate from branch changes.
- Verified backend and ZIP changes are on PR #12 at `812587f`. The pending UI follow-up remains in the local checkout. No Railway credentials or database endpoint were provided to this runtime. No production deployment attempted.
- Staging and rollback: rehearse migration on a protected staging copy, verify the database and media backups before release, record the pre-release commit, and run authenticated and public smoke checks. For an application regression, roll back to the previously verified Railway deployment once schema compatibility is confirmed. If restoring data is required, pause writes, restore the verified backup into a separate database, confirm row counts and application behavior, and switch over only after approval. See [production runbook](PRODUCTION-RUNBOOK.md).
