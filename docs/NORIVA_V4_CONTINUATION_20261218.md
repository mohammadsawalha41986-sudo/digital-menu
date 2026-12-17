# NORIVA V4 continuation — 18 December 2026

## Baseline and change contract
The current feature/production candidate branch is `feat/asad-digital-menu-v2`, commit
`ff7e873caf28c0da2fd3e8950158a0810484149d` (merged PR #19). The GitHub default branch
is older. The actual Railway deployed commit has not been established. This work is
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
- Initial production build passed. Browser checks hit a missing system Chromium
  binary; browser acceptance must be demonstrated before release.
- Public production before deployment: /api/health HTTP 200 with application,
  database and storage up; /m/DG9PP1 and /m/SBH001 both HTTP 200; /admin HTTP 307.
  Both public HTML responses still include Metricool configuration. No production
  settings or data were changed.

## Release gate / remaining work
Do not deploy until CI/E2E succeeds with working browser binaries, and Railway
production access establishes a completed snapshot, logical restore rehearsal,
and the deployed commit. Use the existing V4 production release runbook; do not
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
