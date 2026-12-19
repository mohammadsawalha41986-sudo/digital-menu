# NORIVA V6 — review candidate (19 December 2026)

## Scope
This is a non-production, additive candidate based on `feat/asad-digital-menu-v2`.
It reuses the existing brand draft, version history, role checks, media library,
permanent QR URLs, offer scheduling, catalog, and storefront render path.

- HQ: restaurant workspace cards, tenant-scoped actual counts and existing tenant
  media, name/status filtering, quick menu/design/preview links, navy/gold shell.
- Visual Studio: saved-draft preview refresh, branch/device/language selection,
  reorderable page sections (drag/drop or accessible arrows), promotion controls.
  These settings are saved in the existing brand draft JSON and only reach the
  public menu on an explicit publication. Missing switches default to off.
- Promotions: once-per-session launch dialog when a live offer or discounted
  available dish exists; preferred campaign; inter-category promotional banners;
  automatic placement for BANNER offers and explicit category placement.
  Expired campaigns must not appear; the explicit staff campaign simulation may
  show a non-live campaign without changing its public availability.
- Offer manager: prefilled editor and original media selection, existing image
  preservation, tenant-scoped image validation, new offers default to disabled.

## Compatibility and limits
No database schema migration, production data operation, external marketing
tracking, or deployment is included. Old settings remain available and existing
published layouts are not automatically opted into promotion behavior.
The legacy direct-save screens continue to save immediately; they are clearly
labeled. New disabled offers can be simulated before activation. Full atomic
content versioning for *editing existing live offers*, dishes, prices, media,
and all legacy forms is a subsequent release, not represented as complete here.
The current visual builder is a working draft editor and not yet a free-form
canvas. Identity remains restaurant-specific; no external food assets are added.

## Review/release gate
- Validate candidate CI including unit, PostgreSQL integration, typecheck,
  lint, production build and real-browser E2E.
- Review actual desktop/mobile screenshots using isolated test data.
- Obtain operator approval on the four current restaurant menu codes
  DG9PP1, SBH001, CXGS1B, XAW8AW with staff previews.
- Before any production migration or deployment, verify fresh backup and restore
  rehearsal. No production publish/merge until explicitly approved.
- Follow up with comprehensive admin page UX and AR/EN accessibility audit,
  content-level draft/version orchestration, and real restaurant visual QA.

## Second review increment
- Shared admin visual system through the authenticated shell: consistent cards,
  forms, tables, typography, focus styles and responsive navigation.
- Every restaurant workspace has grouped navigation for menu, appearance,
  campaigns/marketing, operations, and data. Existing routes and back links
  are retained. Direct-save tools carry an explicit warning.
- Tenant-authenticated comparison workspace uses the actual current and draft
  renderer in inert preview mode, with independent device, locale, branch,
  menu, campaign and refresh controls. No publish action is exposed there.
- `scripts/review-preview` builds a separate, static review from *public*
  menu HTML/API snapshots. It bundles the actual SabahApp frontend, preserving
  restaurant branding, photos, choices, category structure and dish prices.
  The snapshot extractor validates item-code identity against public read API.
  It intentionally does not read a production database or private admin data.
  Browser-local test edits are never transmitted and do not constitute server
  drafts; external links and checkout actions are disabled. This is NOT a
  writable staging environment for the administrative backend.
- All four existing menu codes were successfully read: 76 / 122 / 92 / 53
  public dish records respectively (343 total). Standalone offer campaigns
  were empty, but discounted dishes exist; the demo campaign is explicitly
  marked as non-live and does not invent a discount.
- TypeScript, lint (zero errors, four image warnings), build, 1,111 Vitest
  tests and 8 targeted E2E tests passed on the isolated database after shared
  admin changes. Navigation E2E visits 20 existing restaurant/build routes.
- Private static review is intentionally separate from production and is not
  a substitute for per-page production-equivalent, authenticated staging QA,
  nor for atomic server-side drafts across every legacy direct-save editor.
  These two release gates remain open.
