# Restaurant and branch management V4

| Feature | Result |
| --- | --- |
| Restaurant duplication | The platform administrator can copy a restaurant as a draft with a new public identifier. Catalogue, images, branch settings, modifier options, gallery references, channel prices and overrides, offers, delivery bands and scheduled banners are copied. Branch copying is optional and source branch overrides are remapped to new item IDs. Orders, customers, memberships, analytics and API clients are excluded. |
| Branch duplication and conversion | The branch workspace can copy an existing branch into an independent draft and convert a shared branch into an independent draft with typed confirmation. Independent copies get new menu, category, dish and modifier IDs. Branch availability, prices, delivery configuration and channel rates are copied. Conversion retains the same branch URL and pauses publication until the draft is published and the branch is reactivated. |
| Branch deletion | Both branch administration entry points close the public URL and prevent reopening through the ordinary publication form. The branch record, menu, QR key and previous orders are retained. Checkout rechecks the active business and branch under row locks before recording an order. |
| Restaurant lifecycle | Platform administrators can unpublish, archive, restore to draft or permanently delete an archived restaurant after entering its Arabic name. Active branches, orders, customers, loyalty and pricing history prevent permanent deletion. Audit entries are retained. Storage objects are retained. |
| Outstanding acceptance | Branch logo, banner and theme configuration inherit restaurant settings. A branch with a shared catalogue containing several master menus receives one menu in an independent copy. Branches within a restaurant can share media records. The persistent workspace selector was verified across reload and navigation for the branch workspace, and legacy restaurant-wide screens use master scope. |

## Release evidence

- Backed up and restored the local PostgreSQL test fixture. Applied the additive branch deletion migration to the restore and a fresh local database. Production data was not changed.
- Verified that the remote development branch is at 8155db2 and its Railway production deployment is 8469166173. A push to that branch can start a production deployment. V4 stays local while acceptance is incomplete.
- Prisma validation, TypeScript, ESLint and the production build passed. Vitest passed 1,064 tests in 103 files on a freshly migrated and seeded local database.
- Seven focused Playwright checks passed on the production build using mobile Chromium and a 1440 × 900 desktop viewport. They covered persistent selection, branch QR download, draft duplication, archive and restore, eligible restaurant deletion, branch publication and closure, and the direct delivery flow.

## Linked independent workspaces

- The copy dialog now offers a full independent restaurant copy or an independent branch linked to its parent restaurant. A new branch workspace copies every master menu into a separate business scope, including catalogue, branding, banners, media, offers, modifiers and channel listings. Existing shared and single-menu branches keep their original routes.
- The branch selector resolves a linked workspace into its own business administration after checking both scopes. Covered legacy pages use their existing business-scoped queries with the workspace ID. Users with only a parent branch grant still require workspace access before opening it.
- The branch alias routes to its own public workspace after the workspace and alias are published. Removing the branch closes the alias and archives its workspace while retaining orders. The Restaurants page also lists branch statuses, workspace links and QR actions.
- Remaining acceptance includes upgrading existing shared and single-menu branches in place, recursively copying already linked workspaces with their parent, and one-menu-per-branch legacy administration and lifecycle compatibility. A parent copy with nested workspace copying enabled returns a validation error.
- The production backup could not be verified. The configured PostgreSQL instance is local, there is no configured Railway production credential or database connection, and the GitHub integration denied access to repository secret metadata. Production remains on the separately verified release 8155db2.

### Rollback

Before release, record the live Railway deployment and take a restorable production PostgreSQL backup. If the new release fails its checks, use Railway to redeploy the previous verified release. Before returning traffic to code that predates linked workspaces, close the linked public aliases in the production database so they cannot fall back to the parent's catalogue. The schema change is additive. Keep the migration and tenant data in place to preserve any orders recorded after deployment. Recheck health, the parent menus, public URLs and admin access.
- Verified the linked workspace migration on an independently restored fixture. Before and after counts matched for businesses, branches, menus, dishes, media and orders.
- TypeScript, ESLint, Prisma validation and the production build passed for the linked workspace code. Full Vitest passed 1,066 tests in 103 files including the seeded Sabah El Lail Murooj and Qairawan rehearsals and a multi-menu copy. The focused Playwright test verified the linked workspace selector and persistence on the child design page.
- Full Playwright completed on the final application build. Of 248 scheduled cases across mobile, desktop and dependent projects, 247 passed and one was skipped by the suite. Production remained unchanged.

## Final release order follow-up

- A restaurant copy now supports all, selected or no branches. Linked workspaces are staged with new media keys and inserted recursively in the same database transaction as their new parent. The transaction preserves the selected branch hierarchy and applies new public identifiers. Failed staging or transaction attempts remove the newly written media.
- Existing legacy branches can be upgraded in place from Restaurants. The original branch ID, public alias, QR and historical orders remain attached to their original records. The old menu continues during draft preparation; after the workspace is published the original alias goes to the copied location. The published workspace receives new orders separately from the historical branch. Shared branches can remain shared.
- Restaurants now exposes branch search and status filters, copy, preview, link copy, publication controls, archive and restore, and links to edit detailed contact information. Restaurant permanent deletion retains its existing protection for active branches and operating records. Archived branches retain their identifiers for recovery and link safety.
- The release still requires an authorized, verified production database backup. The separate release runbook records the exact operational steps, recovery safeguards and production baseline.
