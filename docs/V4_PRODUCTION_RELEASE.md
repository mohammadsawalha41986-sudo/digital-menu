# Digital Profile OS V4 release gate

## Required Railway access

A Railway project owner or a collaborator authorized to manage PostgreSQL volume backups in the production environment must create the release snapshot. The recovery operator also needs authorized PostgreSQL access that can read the complete application database for a logical export, plus a separate writable PostgreSQL instance for the restore rehearsal. The deployment operator needs permission to manage the application deployment and redeploy an earlier image.

1. In the Railway project, select Production, then the PostgreSQL service and its attached volume. Open Backups, create a manual backup and wait for the completed timestamp. Record the service, environment and timestamp with the release.
2. Export a logical PostgreSQL backup in custom format with `pg_dump` from an authorized connection. Store it in the approved private backup location. Railway volume snapshots restore within the same project and environment and can switch a live service's volume. Use the logical export to prove recovery on separate PostgreSQL rather than exercising restore on the live service.
3. Restore the logical backup with `pg_restore --exit-on-error` to an empty isolated database. Confirm application table counts, reference integrity, migration status, and representative historical orders and published menus. If local media are on a Railway volume, record that volume's backup as well. Keep the export and restore evidence outside GitHub.
4. Record the current successful Railway deployment, then review pending Prisma migrations against the restored copy before releasing. The V4 branch upgrade adds a Boolean column with a default, and the preceding V4 migrations add branch deletion and workspace linkage fields.
5. After deployment, check Railway's deployed commit, application health, and the public menus and admin login. Perform data-changing acceptance checks only against a disposable tenant whose owner has authorized the test.

## Rollback

- Application: redeploy the previous verified application image using Railway's deployment history. Recheck health, the permanent public links and the administration pages.
- Database: additive columns can remain for a code rollback. If linked aliases were created after release, use a rollback build that retains the linked-alias route guard or install explicit routing for those alias paths before switching traffic. Release 8155db2 can serve the parent catalogue for an unknown branch path, even when the branch itself is inactive. Preserve orders and assets created after deployment. For data corruption, restore the pre-release backup to an isolated database first, reconcile post-deployment writes, and switch connections only after the restored data and application version have been verified.
- Production baseline observed for this work: Railway deployment 8469166173 at 8155db2. No production database credential or backup access was available in this Cloud workspace. No deployment branch was updated.

[Railway volume backup documentation](https://docs.railway.com/volumes/backups)

## Local release evidence

- Restored an isolated fixture and advanced Prisma from 55 to 57 migrations. The counts matched before and after for restaurants, branches, menus, items, media and orders. There was no production database connection.
- Prisma schema validation, TypeScript, ESLint and the production build passed. Full Vitest passed 1,067 tests in 103 files after reducing parallelism and allowing for CPU contention.
- Full Playwright scheduled 249 cases. The first run reported 244 passes, two failures, one skip and two dependent customer cases that did not start. Both failed cases and both dependent cases passed on the same application build in a nine-case serial follow-up. The desktop drawer placement check was intentionally skipped on mobile and passed on the desktop project.
- The browser QA covered in-place upgrade from Restaurants, the original QR route before cutover, publication to the linked workspace, archival, restoration, and direct ordering in the customer project. The isolated database rehearsal covered copying the Sabah Al Sahafa branch as a standalone restaurant, upgrading it in place and cloning it with its parent.
- Public health, the Asad and Sabah menus, and the administration login responded successfully on the existing production release. No production record was created or changed.
