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
