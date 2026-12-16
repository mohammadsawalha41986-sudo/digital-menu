# Railway Safe Staging Deployment, Backup/Restore & Rollback Plan — Asad Digital Menu V2

## 1. Migration Safety Overview
All database migrations layered on top of production `a67dedb` are **100% additive and non-destructive**:
- `prisma/migrations/20261216150000_global_marketing_and_delivery_platforms/migration.sql`

They do **not** drop tables, drop columns, alter existing prices (`menu_items.priceMinor`), touch existing QR permanent links (`/m/{publicId}`), or delete customer/order/media records.

---

## 2. Pre-Deployment Checklist (Requires Railway CLI / Credentials)

> **Current Environment Status**: The execution sandbox does not have Railway CLI (`railway`) or `RAILWAY_TOKEN` mounted, so live Railway Staging/Production commands must be executed from an authorized deployment workstation or CI runner with Railway access.

### Step 1 — Verify Production Project & Active Branch
```bash
railway whoami
railway status
railway environment list
```
Confirm Production is linked to `claude/digital-menu-production-oih46i` and verify `DATABASE_URL` points to Production PostgreSQL before taking a backup.

### Step 2 — Create & Verify Real PostgreSQL Backup
```bash
export BACKUP_FILE="prod-backup-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" -f "$BACKUP_FILE"

# Verify archive integrity and restoreability into a clean temporary database:
pg_restore --list "$BACKUP_FILE" > /dev/null
createdb -h "$VERIFY_HOST" -U "$VERIFY_USER" restore_check
pg_restore --no-owner --no-privileges -d restore_check "$BACKUP_FILE"
psql -h "$VERIFY_HOST" -U "$VERIFY_USER" -d restore_check -c "SELECT count(*) FROM businesses; SELECT count(*) FROM menu_items;"
dropdb -h "$VERIFY_HOST" -U "$VERIFY_USER" restore_check
```

### Step 3 — Create Isolated Staging Environment & Deploy PR #12
```bash
railway environment new staging
railway environment staging
# Connect branch feat/asad-digital-menu-v2 to the staging service
railway up --detach
```
Copy a sanitized snapshot (or backup restore) into Staging's isolated PostgreSQL instance (`STAGING_DATABASE_URL`) — **never point Staging at Production `DATABASE_URL`**.

### Step 4 — Apply Additive Migrations on Staging
```bash
DATABASE_URL="$STAGING_DATABASE_URL" npx prisma migrate deploy
DATABASE_URL="$STAGING_DATABASE_URL" npx prisma migrate status
```

### Step 5 — Staging Verification Suite
1. Verify permanent public QR links load with HTTP 200 and intact prices:
   - `/m/DG9PP1?lang=ar` and `/m/DG9PP1?lang=en` (Asad Al Hamra)
   - Other existing restaurants on the platform (confirm zero cross-tenant visual or data impact)
2. Verify Customer Flows:
   - Hero cover, promo banners, category photo tiles, Best Sellers, search, mobile bottom nav dock
   - Product detail modal (rice/size/extras modifiers, calories, allergens)
   - Fast Checkout (`POST /api/checkout/quote`, `POST /api/checkout/submit`, coupons, loyalty single-use reward, named delivery zones, feast pre-orders, WhatsApp confirmation)
   - Order History & 1-tap Re-order (`POST /api/orders/track`)
   - Outbound delivery platform redirect & UTM tracking (`GET /go/{publicId}/{channelSlug}`)
3. Verify Admin Flows (all 19 independent pages + `/admin/delivery-platforms`):
   - Dashboard, Menu Management, Products (incl. 5 hidden Asad Classics drafts), Categories, Modifiers, Image Library (crop/compress/ZIP), Banners, Offers & Coupons (with live preview & profitability calculator), Online Sales Channels (all 14 platforms per restaurant & branch), Channel Pricing (bulk update, CSV/Excel import/export), Orders, Delivery Zones, Corporate Catering, Customers, Loyalty, Analytics (13 real metrics), Settings (Homepage controls + honest Payment diagnostic), Users & Permissions, Audit Logs.
4. Deliver Staging URL and Visual QA screenshots to management and **await explicit approval** before merging PR #12 into Production.

---

## 3. Instant Rollback Plan

### Scenario A — Application Code Regression (Zero Data Loss)
Because both V2 migrations are strictly additive, the previous Production commit (`claude/digital-menu-production-oih46i`) remains **100% backward-compatible** with the upgraded database schema:
1. In Railway Production Dashboard → Deployments → select the previous healthy deployment → click **Rollback** (takes < 30 seconds).
2. Or via Git: revert the merge commit on `claude/digital-menu-production-oih46i` and push.
3. No destructive database rollback is needed; all existing rows and newly created V2 tables remain safely intact.

### Scenario B — Full Database Point-in-Time Restore (Worst-Case)
If a full database restore is ever required:
1. Place the app in maintenance mode / pause web traffic.
2. Restore the verified pre-deploy `pg_dump` custom archive:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges -d "$PROD_DATABASE_URL" "$BACKUP_FILE"
   ```
3. Redeploy the previous Production release and verify `/m/DG9PP1` and `/admin/businesses`.
