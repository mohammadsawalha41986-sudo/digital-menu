# NORIVA V4 continuation — 18 December 2026

## Baseline and change contract
The current feature/production candidate branch is `feat/asad-digital-menu-v2`, commit
`ff7e873caf28c0da2fd3e8950158a0810484149d` (merged PR #19). The GitHub default branch
is older. Railway production confirms active deployment `5dfcc051-4d2f-4c95-af75-33dd0782fe35`, Merge PR #19, matching the GitHub baseline. Prior deployment history is retained. This work is
a small, reviewable first release, not a complete V4 redesign.

### Implemented in the candidate
- Regular menu-grid cells retain their track width even when the last row contains
  only one dish. Explicit featured and list layouts remain; discounts and ordering
  remain unchanged.
- Metricool is retired from the active provider set, rejected by save/verify actions,
  omitted from storefront serialization and dashboard integration counts, blocked
  in client initialization, and removed from the storefront CSP. Its historical
  records and migrations are retained; no production data changes or new migrations.
- The non-financial marketing policy applies to every existing and future restaurant.
  Marketing reports exclude operational orders, revenue and channel economics and
  never calculate ROAS. Internal ad-spend records, orders, prices, and accounting remain intact.
- Disabled branch-specific tracker configuration overrides inherited configuration
  rather than silently re-enabling the business-level tracker.
- A script reachability check or configured Search Console meta tag no longer
  constitutes verification of the external account or receipt of marketing events.
  The verification probe validates its stored URL and rejects redirects.
- Regression assertions cover grid sizing, discount cards, legacy Metricool rows,
  the public CSP and non-financial marketing. Playwright binds its test server to
  loopback explicitly.

## Fresh evidence (local isolated PostgreSQL 16.16)
- 59 existing migrations applied successfully; schema status up to date.
- Seeded fictional test data using Node's tsx loader (the tsx CLI IPC socket is
  unavailable in this execution sandbox).
- Vitest: 108 files, 1,090 tests passed with REQUIRE_DATABASE=1.
- TypeScript: passed. ESLint: no errors, one pre-existing image optimization warning.
- Production build passed. Real Chromium: 249 Playwright tests passed, one skipped; focused suite 39/39. Portable browser was used in the temporary test environment.
- Public production before deployment: /api/health HTTP 200 with application,
  database and storage up; /m/DG9PP1 and /m/SBH001 both HTTP 200; /admin HTTP 307.
  Both public HTML responses still include Metricool configuration. 65/65 and 53/53 unique image sources respectively returned HTTP 200 with image MIME. CXGS1B (Sabah Al Murooj) and XAW8AW (Chickens Bar) also returned HTTP 200; 26/26 and 35/35 unique image sources returned HTTP 200 with image MIME. This is reachability, not visual approval. No production settings or data were changed.

## Production backup and data audit (read-only Railway evidence)
Latest reported successful logical backup: 17 December 2026, 14:07 Riyadh, identifier `20261217T110520Z`. `DB_VERIFY OK`, 1,273 media keys copied, zero missing, 300 originals served successfully. Seven backups kept; backup volume utilization 78%. The repository backup script performs a temporary logical restore and compares core table counts before logging DB_VERIFY OK. This is evidence of a completed backup and the prior job’s restore verification, not a new pre-release snapshot or an independent restore run performed in this session.

| Public code | Active dishes | No EN | No description | No calories | No photo | Shared photo indicators |
|---|---:|---:|---:|---:|---:|---:|
| DG9PP1 (Asad) | 76 | 6 | 30 | 76 | 0 | 11 |
| SBH001 (Sabah Sahafa) | 244 | 26 | 240 | 244 | 116 | 52 |
| CXGS1B (Sabah Al Murooj) | 244 | 26 | 240 | 244 | 116 | 52 |
| XAW8AW (Chickens Bar) | 61 | 4 | 61 | 29 | 8 | 9 |

Counts come from backup audit on 17 December, and are not necessarily unique across branch codes. Shared photos require visual review, not automatic replacement. Do not invent food imagery, ingredients, allergens or nutritional information.

## Dependency remediation candidate
Updated Next.js and ESLint config to 16.5.3, sharp 0.35.6, Zod 4.6.7, aligned Prisma CLI/client/adapter 7.10.1 and refreshed compatible transitive dependencies. npm audit production entries reduced from 21 (2 critical, 12 high, 7 moderate) to 11 (0 critical, 5 high, 6 moderate). Remaining Prisma/effect and ExcelJS/archive dependencies require remediation or reviewed mitigation; no forced downgrade or prerelease major upgrade. Repeated database status, Vitest, typecheck, lint and production build passed; the full Playwright rerun also passed 249 tests with one intentional mobile skip (desktop-only layout). Initial GitHub CI passed; CI for dependency follow-up is required.

## Release gate / remaining work
Do not deploy until CI/E2E succeeds on the upgraded dependency candidate, a fresh
production snapshot and logical restore rehearsal are verified, and all remaining
high-severity dependency findings are remediated or explicitly mitigated. The existing deployed commit is already recorded above. Production logs also showed a Prisma OpenSSL detection warning on the previous deployment; verify the container image and pin the isolated migrator installation before release. The backup script currently logs missing media counts but can continue to BACKUP_DONE; harden this validation before using the marker as the sole release gate. Use the existing V4 production release runbook; do not
run test seed data against production. After release, independently confirm
public mobile/desktop rendering, old QR routes, checkout, admin, and network
requests with both accepted and declined consent. Verify direct external events
in each real account; inspect GTM tags, automatic events and any provider-side
financial collection before marking accounts verified. No account creation,
marketing budget changes, external service activation, or production deployment
was performed by this change.

Continue the larger UI/UX and image audit, design configuration, branch workspaces,
SEO, signage, data-source reports, visual QA and existing account integrations
after this candidate. Do not infer completion or marketing attribution from HTTP
success or the existence of a tracker ID.
