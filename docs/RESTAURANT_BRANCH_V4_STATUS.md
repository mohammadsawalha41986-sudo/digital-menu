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
