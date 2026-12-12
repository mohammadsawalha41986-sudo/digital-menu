import { discountFieldValues } from './discount-fields';
import { MAX_LINKS } from './upsell-links';
import type { z } from 'zod';
import { generatePublicId, isValidPublicId } from '@/lib/public-id';
import { formatMinorAsDecimal, parsePriceToMinor } from '@/lib/money';
import { prisma } from '@/server/db/client';
import { diffFields, recordAudit } from '@/server/audit/log';
import {
  TenantAccessError,
  requireBranchContext,
  requireTenantContext,
  roleAtLeast,
  tenantScope,
  type AuthenticatedUser,
} from '@/server/tenancy/context';
import { isValidTemplateSelection } from '@/templates/registry';
import { isFoodBusinessType } from './validation';
import { sectionKeyFor, uniqueKey } from '@/lib/keys';
import { isSectionStyle } from '@/templates/street-food/sabah/section-layout';
import { isSectionRole } from '@/lib/upsell';
import { parseSnapshot, summarise } from '@/server/menus/snapshot';
import {
  applySnapshot,
  currentSnapshot,
  pendingChanges,
  writeVersionContent,
} from '@/server/menus/versioning';
import { parseWorkingHours, type WorkingHours } from '@/server/business/hours';
import { Prisma } from '@/generated/prisma/client';
import type {
  branchSchema,
  brandSchema,
  businessSchema,
  categorySchema,
  categoryCreateSchema,
  itemSchema,
  menuSchema,
  templateSelectionSchema,
} from './validation';

/**
 * Admin write services.
 *
 * Every function here takes the *acting user* and a business identifier, and
 * resolves a tenant context before touching a row (master spec §128; GOALS I8).
 * No function accepts a pre-resolved business id from a caller, because that
 * would make it possible to bypass the check by calling the service directly.
 *
 * Each write also records an audit entry, and price changes record both the
 * old and new value — that is the one an operator is asked about months later
 * (§124).
 */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

type BusinessInput = z.infer<typeof businessSchema>;
type BranchInput = z.infer<typeof branchSchema>;
type BrandOutput = z.infer<typeof brandSchema>;
type MenuDesignKey =
  | 'menuPage'
  | 'menuCard'
  | 'menuPrice'
  | 'menuSale'
  | 'textScale'
  | 'spacing'
  | 'imageShape'
  | 'sectionOrder'
  | 'offersInsideMenu'
  | 'heroEffect'
  | 'dishEffect'
  | 'backgroundStyle';
/** Callers that only set the palette leave the menu design settings as they are. */
type BrandInput = Omit<BrandOutput, MenuDesignKey> & Partial<Pick<BrandOutput, MenuDesignKey>>;
type MenuInput = z.infer<typeof menuSchema>;
type CategoryInput = z.infer<typeof categorySchema>;
type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
type ItemInput = z.infer<typeof itemSchema>;
type TemplateInput = z.infer<typeof templateSelectionSchema>;

// --- Businesses ------------------------------------------------------------

/**
 * Creates a business and its public identifier.
 *
 * Only a platform super admin may create tenants: there is no membership to
 * check against for a business that does not exist yet, so the check is the
 * platform role.
 */
export async function createBusiness(user: AuthenticatedUser, input: BusinessInput) {
  if (user.role !== 'SUPER_ADMIN') throw new TenantAccessError('Only platform staff may create a business');
  if (!isFoodBusinessType(input.type)) {
    throw new ValidationError('Only restaurants, cafés, bakeries and dessert shops can be created');
  }

  const publicId = await allocatePublicId();

  const business = await prisma.$transaction(async (tx) => {
    const created = await tx.business.create({
      data: { ...input, publicId },
    });

    // The creator gets an owner membership so tenant-scoped operations work
    // through the ordinary path rather than relying on the platform role.
    await tx.businessMembership.create({
      data: { userId: user.id, businessId: created.id, role: 'OWNER' },
    });

    await tx.brandTheme.create({ data: { businessId: created.id } });

    return created;
  });

  await recordAudit({
    action: 'business.created',
    entity: 'business',
    entityId: business.id,
    businessId: business.id,
    userId: user.id,
    metadata: { publicId, slug: business.slug },
  });

  return business;
}

/**
 * Allocates a collision-free public id.
 *
 * Retries rather than trusting randomness: the id space is deliberately small
 * and legible, so collisions are rare but not impossible, and a duplicate
 * would be catastrophic — two businesses behind one printed QR.
 */
async function allocatePublicId(attempts = 8): Promise<string> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const candidate = generatePublicId();
    const existing = await prisma.business.findUnique({
      where: { publicId: candidate },
      select: { id: true },
    });

    if (!existing) return candidate;
  }

  throw new Error('Could not allocate a unique public identifier');
}

export async function updateBusiness(
  user: AuthenticatedUser,
  businessId: string,
  input: BusinessInput,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  const before = await prisma.business.findUniqueOrThrow({ where: { id: context.businessId } });

  // A legacy non-food type may be kept as it is, but never newly chosen.
  if (input.type !== before.type && !isFoodBusinessType(input.type)) {
    throw new ValidationError('Choose restaurant, café, bakery or dessert shop');
  }

  // The public id is never in the update payload — it is the printed QR.
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.business.update({ where: { id: context.businessId }, data: input });
    if (result.status === 'ACTIVE') await tx.branch.updateMany({
      where: { workspaceBusinessId: result.id, legacyMenuFallback: true }, data: { legacyMenuFallback: false },
    });
    return result;
  });

  await recordAudit({
    action: before.status === updated.status ? 'business.updated' : 'business.status_changed',
    entity: 'business',
    entityId: updated.id,
    businessId: updated.id,
    userId: user.id,
    metadata: diffFields(before as unknown as Record<string, unknown>, input),
  });

  return updated;
}

// --- Branding and template -------------------------------------------------

export async function updateBrand(user: AuthenticatedUser, businessId: string, input: BrandInput) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  const before = await prisma.brandTheme.findUnique({ where: { businessId: context.businessId } });

  const theme = await prisma.brandTheme.upsert({
    where: { businessId: context.businessId },
    update: input,
    create: { businessId: context.businessId, ...input },
  });

  await recordAudit({
    action: 'brand.updated',
    entity: 'brand_theme',
    entityId: theme.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: before ? diffFields(before as unknown as Record<string, unknown>, input) : { created: true },
  });

  return theme;
}

/**
 * Switches template family or variant. Presentation only: no identifier, URL,
 * QR, menu row or analytics record is touched (master spec §149).
 */
export async function updateTemplate(
  user: AuthenticatedUser,
  businessId: string,
  input: TemplateInput,
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  if (!isValidTemplateSelection(input.templateKey, input.variantKey)) {
    throw new ValidationError('Unknown template or layout variant');
  }

  const before = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: { templateKey: true, variantKey: true },
  });

  const updated = await prisma.business.update({
    where: { id: context.businessId },
    data: { templateKey: input.templateKey, variantKey: input.variantKey },
  });

  await recordAudit({
    action: 'template.changed',
    entity: 'business',
    entityId: updated.id,
    businessId: updated.id,
    userId: user.id,
    metadata: diffFields(before, input),
  });

  return updated;
}

// --- Branches --------------------------------------------------------------

export async function createBranch(user: AuthenticatedUser, businessId: string, input: BranchInput) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  const branch = await prisma.branch.create({
    data: { ...input, businessId: context.businessId },
  });

  await recordAudit({
    action: 'branch.created',
    entity: 'branch',
    entityId: branch.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: branch.key },
  });

  return branch;
}

export async function updateBranch(
  user: AuthenticatedUser,
  businessId: string,
  branchId: string,
  input: BranchInput,
) {
  const context = await requireBranchContext(user, businessId, branchId, 'MANAGER');

  // `updateMany` with the tenant scope, not `update` by id: a branch id from
  // another tenant then matches nothing instead of being updated.
  const result = await prisma.branch.updateMany({
    where: { id: branchId, ...tenantScope(context), deletedAt: null },
    data: { ...input, key: undefined },
  });

  if (result.count === 0) throw new TenantAccessError('Branch not found');

  await recordAudit({
    action: 'branch.updated',
    entity: 'branch',
    entityId: branchId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: input.key },
  });
}

export async function deleteBranch(user: AuthenticatedUser, businessId: string, branchId: string) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  await prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { id: branchId, ...tenantScope(context), deletedAt: null }, select: { workspaceBusinessId: true },
    });
    const result = await tx.branch.updateMany({
      where: { id: branchId, ...tenantScope(context), deletedAt: null },
      data: { isActive: false, deletedAt: new Date() },
    });
    if (result.count === 0) throw new TenantAccessError('Branch not found');
    if (branch?.workspaceBusinessId) await tx.business.update({
      where: { id: branch.workspaceBusinessId }, data: { status: 'INACTIVE' },
    });

    await tx.auditLog.create({ data: {
      action: 'branch.deleted', entity: 'branch', entityId: branchId,
      businessId: context.businessId, userId: user.id,
    } });
  });
}

// --- Menus, categories, items ---------------------------------------------

export async function createMenu(user: AuthenticatedUser, businessId: string, input: MenuInput) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  const menu = await prisma.menu.create({ data: { ...input, businessId: context.businessId } });

  await recordAudit({
    action: 'menu.created',
    entity: 'menu',
    entityId: menu.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: menu.key },
  });

  return menu;
}

export async function updateMenu(
  user: AuthenticatedUser,
  businessId: string,
  menuId: string,
  input: MenuInput,
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  const result = await prisma.menu.updateMany({
    where: { id: menuId, ...tenantScope(context) },
    data: input,
  });

  if (result.count === 0) throw new TenantAccessError('Menu not found');

  await recordAudit({
    action: 'menu.updated',
    entity: 'menu',
    entityId: menuId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: input.key, status: input.status },
  });
}

/**
 * Publishes a menu: appends a version and repoints the current pointer.
 *
 * Atomic on purpose. A menu observed between the two writes would have no
 * current version and would vanish from the public profile — which is exactly
 * the kind of flicker a printed QR must never produce (§125).
 */
export async function publishMenu(user: AuthenticatedUser, businessId: string, menuId: string, branchId?: string) {
  const context = branchId ? await requireBranchContext(user, businessId, branchId, 'EDITOR') : await requireTenantContext(user, businessId, 'EDITOR');

  const version = await prisma.$transaction(async (tx) => {
    const menu = await tx.menu.findFirst({
      where: { id: menuId, ...tenantScope(context), ...(branchId ? { independentBranch: { id: branchId, businessId } } : {}) },
      select: { id: true, key: true },
    });

    if (!menu) throw new TenantAccessError('Menu not found');

    // What is live right now, read before anything moves, so the version we
    // are about to write can record what it changed (§84).
    const previous = await currentSnapshot(tx, menu.id);

    const latest = await tx.menuVersion.findFirst({
      where: { menuId: menu.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const created = await tx.menuVersion.create({
      data: {
        menuId: menu.id,
        version: (latest?.version ?? 0) + 1,
        publishedAt: new Date(),
        publishedById: user.id,
      },
    });

    const { diff } = await writeVersionContent(tx, created.id, menu.id, previous);

    // The pointer moves last, inside the same transaction: a visitor reads
    // either the old version or the new one, never a half-written menu (§83).
    await tx.menu.update({
      where: { id: menu.id },
      data: { currentVersionId: created.id, status: 'ACTIVE' },
    });

    return { ...created, summary: summarise(diff) };
  });

  await recordAudit({
    action: 'menu.published',
    entity: 'menu',
    entityId: menuId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { version: version.version, ...version.summary },
  });

  return version;
}

/**
 * Restores a previously published version (§85).
 *
 * A rollback is itself a publish: it creates a *new* version whose content is
 * the old one's, rather than deleting the versions in between. History stays
 * append-only, so a rollback can itself be rolled back, and the audit trail
 * never loses the fact that something was live.
 *
 * The QR, the public id and the public URL are untouched — restoring content
 * is precisely the kind of change GOALS I2 says must not disturb them.
 */
export async function restoreMenuVersion(
  user: AuthenticatedUser,
  businessId: string,
  menuId: string,
  versionId: string,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  const result = await prisma.$transaction(async (tx) => {
    const menu = await tx.menu.findFirst({
      where: { id: menuId, ...tenantScope(context) },
      select: { id: true },
    });

    if (!menu) throw new TenantAccessError('Menu not found');

    // Scoped through the menu, so a version id from another business is a
    // not-found rather than a restore of somebody else's content.
    const target = await tx.menuVersion.findFirst({
      where: { id: versionId, menuId: menu.id },
      select: { id: true, version: true, snapshot: true },
    });

    if (!target) throw new TenantAccessError('Version not found');

    const snapshot = parseSnapshot(target.snapshot);

    if (!snapshot) {
      throw new ValidationError(
        `Version ${target.version} was published before content snapshots existed, so there is nothing to restore.`,
      );
    }

    const previous = await currentSnapshot(tx, menu.id);

    await applySnapshot(tx, menu.id, context.businessId, snapshot);

    const latest = await tx.menuVersion.findFirst({
      where: { menuId: menu.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const created = await tx.menuVersion.create({
      data: {
        menuId: menu.id,
        version: (latest?.version ?? 0) + 1,
        publishedAt: new Date(),
        publishedById: user.id,
        restoredFromVersion: target.version,
        notes: `Restored from version ${target.version}`,
      },
    });

    const { diff } = await writeVersionContent(tx, created.id, menu.id, previous);

    await tx.menu.update({
      where: { id: menu.id },
      data: { currentVersionId: created.id, status: 'ACTIVE' },
    });

    return { version: created, restoredFrom: target.version, summary: summarise(diff) };
  });

  await recordAudit({
    action: 'menu.restored',
    entity: 'menu',
    entityId: menuId,
    businessId: context.businessId,
    userId: user.id,
    metadata: {
      version: result.version.version,
      restoredFrom: result.restoredFrom,
      ...result.summary,
    },
  });

  return result;
}

/** Version history for the menus screen, newest first. */
export async function getMenuVersions(
  user: AuthenticatedUser,
  businessId: string,
  menuId: string,
) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');

  const menu = await prisma.menu.findFirst({
    where: { id: menuId, ...tenantScope(context) },
    select: { id: true, key: true, titleAr: true, titleEn: true, currentVersionId: true },
  });

  if (!menu) throw new TenantAccessError('Menu not found');

  const versions = await prisma.menuVersion.findMany({
    where: { menuId: menu.id },
    orderBy: { version: 'desc' },
    take: 50,
    select: {
      id: true,
      version: true,
      publishedAt: true,
      notes: true,
      summary: true,
      snapshot: true,
      restoredFromVersion: true,
      publishedBy: { select: { name: true, email: true } },
    },
  });

  return {
    menu,
    versions: versions.map((version) => ({
      id: version.id,
      version: version.version,
      publishedAt: version.publishedAt,
      notes: version.notes,
      restoredFromVersion: version.restoredFromVersion,
      publishedBy: version.publishedBy?.name ?? null,
      summary: version.summary as Record<string, number | boolean> | null,
      // Reported rather than assumed: versions from before snapshotting exist
      // and must be shown as un-restorable instead of failing on click.
      restorable: parseSnapshot(version.snapshot) !== null,
      isLive: version.id === menu.currentVersionId,
    })),
  };
}

/** The draft-versus-live comparison shown before publishing (§10). */
export async function getPendingChanges(
  user: AuthenticatedUser,
  businessId: string,
  menuId: string,
) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');

  const menu = await prisma.menu.findFirst({
    where: { id: menuId, ...tenantScope(context) },
    select: { id: true },
  });

  if (!menu) throw new TenantAccessError('Menu not found');

  return pendingChanges(prisma, menu.id);
}

/** Names compared the way an owner reads them: trimmed, spaces folded. */
const sameName = (a: string, b: string) => a.trim().replace(/\s+/g, ' ') === b.trim().replace(/\s+/g, ' ');

async function validateCategoryLinks(
  tx: Prisma.TransactionClient,
  businessId: string,
  menuId: string,
  input: Pick<CategoryInput, 'parentId' | 'imageMediaId'>,
  categoryId?: string,
) {
  if (input.parentId) {
    const parent = await tx.menuCategory.findFirst({
      where: { id: input.parentId, businessId, menuId, parentId: null, archivedAt: null },
    });
    const hasChildren = categoryId && await tx.menuCategory.count({ where: { parentId: categoryId } });
    if (!parent || parent.id === categoryId || hasChildren) {
      throw new ValidationError('Choose an unarchived main category from this menu. Only one level of subcategories is supported.');
    }
  }
  if (input.imageMediaId && !await tx.media.findFirst({ where: { id: input.imageMediaId, businessId } })) {
    throw new TenantAccessError('Image not found');
  }
}

export async function createCategory(
  user: AuthenticatedUser,
  businessId: string,
  menuId: string,
  input: CategoryCreateInput,
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  const menu = await prisma.menu.findFirst({
    where: { id: menuId, ...tenantScope(context) },
    select: { id: true, categories: { select: { key: true, nameAr: true, sortOrder: true } } },
  });

  if (!menu) throw new TenantAccessError('Menu not found');

  // Two sections with one name would be indistinguishable to the owner and
  // to every customer reading the menu.
  if (menu.categories.some((existing) => sameName(existing.nameAr, input.nameAr))) {
    throw new ValidationError(`A section named “${input.nameAr.trim()}” already exists in this menu`);
  }

  const taken = menu.categories.map((existing) => existing.key);
  if (input.key && taken.includes(input.key)) {
    throw new ValidationError(`The section key “${input.key}” is already used in this menu`);
  }
  const key = input.key ?? uniqueKey(sectionKeyFor(input.nameAr, input.nameEn), taken);
  const sortOrder =
    input.sortOrder ?? menu.categories.reduce((last, existing) => Math.max(last, existing.sortOrder + 1), 0);

  const category = await prisma.$transaction(async (tx) => {
    await validateCategoryLinks(tx, context.businessId, menu.id, input);
    return tx.menuCategory.create({ data: { ...input, key, sortOrder, menuId: menu.id, businessId: context.businessId } });
  }, { isolationLevel: 'Serializable' })
    .catch((error: unknown) => {
      // Another save made the same key a moment ago.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ValidationError('That section was just added — reload the page');
      }
      throw error;
    });

  await recordAudit({
    action: 'category.created',
    entity: 'menu_category',
    entityId: category.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: category.key },
  });

  return category;
}

export async function updateCategory(
  user: AuthenticatedUser,
  businessId: string,
  categoryId: string,
  input: CategoryInput,
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  await prisma.$transaction(async (tx) => {
    const category = await tx.menuCategory.findFirst({
      where: { id: categoryId, ...tenantScope(context) },
      select: { menuId: true, archivedAt: true },
    });
    if (!category) throw new TenantAccessError('Category not found');
    if (category.archivedAt && input.isActive) throw new ValidationError('Restore the category before showing it.');
    await validateCategoryLinks(tx, context.businessId, category.menuId, input, categoryId);
    await tx.menuCategory.update({ where: { id: categoryId }, data: input });
  }, { isolationLevel: 'Serializable' });

  await recordAudit({
    action: 'category.updated',
    entity: 'menu_category',
    entityId: categoryId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { key: input.key },
  });
}

export async function deleteCategory(
  user: AuthenticatedUser,
  businessId: string,
  categoryId: string,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM menu_categories WHERE id = ${categoryId} AND "businessId" = ${context.businessId} FOR UPDATE
    `;
    if (!locked.length) throw new TenantAccessError('Category not found');
    const [dishes, children] = await Promise.all([
      tx.menuItem.count({ where: { categoryId } }),
      tx.menuCategory.count({ where: { parentId: categoryId } }),
    ]);
    if (dishes) throw new ValidationError(`This section still has ${dishes} ${dishes === 1 ? 'dish' : 'dishes'}; move them first`);
    if (children) throw new ValidationError('Move the subcategories before deleting this category.');

    await tx.menuCategory.delete({ where: { id: categoryId } });
  });

  await recordAudit({
    action: 'category.deleted',
    entity: 'menu_category',
    entityId: categoryId,
    businessId: context.businessId,
    userId: user.id,
  });
}

export async function setCategoryArchived(user: AuthenticatedUser, businessId: string, categoryId: string, archived: boolean) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const result = await prisma.menuCategory.updateMany({
    where: { id: categoryId, ...tenantScope(context) },
    data: { archivedAt: archived ? new Date() : null, isActive: false },
  });
  if (!result.count) throw new TenantAccessError('Category not found');
  await recordAudit({
    action: archived ? 'category.archived' : 'category.restored',
    entity: 'menu_category', entityId: categoryId, businessId: context.businessId, userId: user.id,
  });
}

export interface UpsertItemResult {
  id: string;
  created: boolean;
}

/**
 * Creates or updates an item, matched on its business-scoped item code.
 *
 * The same code path backs the admin form and the Excel importer, which is
 * what makes "export, edit, re-import" update rather than duplicate (§66).
 */
export async function upsertItem(
  user: AuthenticatedUser,
  businessId: string,
  input: ItemInput,
): Promise<UpsertItemResult> {
  const context = await requireTenantContext(user, businessId, 'EDITOR');

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: { currency: true },
  });

  // A section key is unique within a menu, not across a restaurant's menus:
  // "drinks" may exist in lunch and dinner both. The menu decides, then the
  // menu the dish is already in; a key that still names two sections is
  // refused rather than guessed.
  const [candidates, current] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { key: input.categoryKey, ...(input.menuId ? { menuId: input.menuId } : {}), ...tenantScope(context) },
      select: { id: true, menuId: true },
    }),
    prisma.menuItem.findUnique({
      where: { businessId_itemCode: { businessId: context.businessId, itemCode: input.itemCode } },
      select: { category: { select: { menuId: true } } },
    }),
  ]);
  const category =
    candidates.length === 1
      ? candidates[0]
      : candidates.find((candidate) => candidate.menuId === current?.category.menuId);

  if (!category) {
    throw new ValidationError(
      candidates.length > 1
        ? `The section ${input.categoryKey} is in more than one menu; choose the menu`
        : `Unknown category: ${input.categoryKey}`,
    );
  }

  const priceMinor =
    input.price.trim() === '' ? null : parsePriceToMinor(input.price, business.currency);

  if (input.price.trim() !== '' && priceMinor === null) {
    // Refuse rather than guess: a wrong price reaches a printed menu.
    throw new ValidationError(`Could not read the price "${input.price}"`);
  }

  const existing = await prisma.menuItem.findUnique({
    where: { businessId_itemCode: { businessId: context.businessId, itemCode: input.itemCode } },
    select: { id: true, priceMinor: true },
  });

  const data = {
    categoryId: category.id,
    nameAr: input.nameAr,
    nameEn: input.nameEn,
    descriptionAr: input.descriptionAr,
    descriptionEn: input.descriptionEn,
    priceMinor,
    currency: business.currency,
    calories: input.calories,
    servingSizeAr: input.servingSizeAr,
    servingSizeEn: input.servingSizeEn,
    ingredientsAr: input.ingredientsAr,
    ingredientsEn: input.ingredientsEn,
    allergens: input.allergens,
    tags: input.tags,
    availability: input.availability,
    isFeatured: input.isFeatured,
    sortOrder: input.sortOrder,
  };

  const item = await prisma.menuItem.upsert({
    where: { businessId_itemCode: { businessId: context.businessId, itemCode: input.itemCode } },
    update: data,
    create: { ...data, businessId: context.businessId, itemCode: input.itemCode },
  });

  await recordAudit({
    action: existing ? 'item.updated' : 'item.created',
    entity: 'menu_item',
    entityId: item.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { itemCode: item.itemCode },
  });

  // A price change gets its own entry carrying both values — this is the one
  // an operator is asked to account for later (§124).
  if (existing && existing.priceMinor !== priceMinor) {
    await recordAudit({
      action: 'item.price_changed',
      entity: 'menu_item',
      entityId: item.id,
      businessId: context.businessId,
      userId: user.id,
      metadata: {
        itemCode: item.itemCode,
        from: existing.priceMinor,
        to: priceMinor,
        currency: business.currency,
      },
    });

    // And a PriceHistory row, because that is what the history screen reads
    // (§147). The importer and bulk edit already wrote one; editing an item by
    // hand did not, which left the most ordinary way of changing a price as
    // the one way that never appeared in its history.
    await prisma.priceHistory.create({
      data: {
        businessId: context.businessId,
        itemId: item.id,
        itemCode: item.itemCode,
        oldPriceMinor: existing.priceMinor,
        newPriceMinor: priceMinor,
        currency: business.currency,
        changedById: user.id,
      },
    });
  }

  return { id: item.id, created: !existing };
}

export async function deleteItem(user: AuthenticatedUser, businessId: string, itemId: string) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');

  const result = await prisma.menuItem.deleteMany({
    where: { id: itemId, ...tenantScope(context) },
  });

  if (result.count === 0) throw new TenantAccessError('Item not found');

  await recordAudit({
    action: 'item.deleted',
    entity: 'menu_item',
    entityId: itemId,
    businessId: context.businessId,
    userId: user.id,
  });
}

// --- Reads used by admin screens ------------------------------------------

/** Businesses the acting user may see. A super admin sees the platform. */
export async function listBusinessesForUser(user: AuthenticatedUser) {
  const where =
    user.role === 'SUPER_ADMIN' ? {} : { memberships: { some: { userId: user.id } } };

  return prisma.business.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      publicId: true,
      slug: true,
      nameAr: true,
      nameEn: true,
      type: true,
      status: true,
      templateKey: true,
      updatedAt: true,
      // Enough brand surface to render a swatch next to the business name
      // and show the live palette in listings — the dashboard uses this to
      // make each row visually distinguishable at a glance.
      brandTheme: {
        select: {
          colorPrimary: true,
          colorAccent: true,
          colorBackground: true,
        },
      },
      logo: {
        select: {
          storageKey: true,
          sourceUrl: true,
          altAr: true,
          altEn: true,
        },
      },
      workspaceForBranch: { select: { id: true, businessId: true } },
      branches: {
        select: { id: true, key: true, nameAr: true, nameEn: true, isActive: true, workspaceBusinessId: true, deletedAt: true },
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
      },
      _count: { select: { menus: true, branches: true, items: true, categories: true } },
    },
  });
}

/** Loads one business for admin, enforcing the tenant grant first. */
export async function getBusinessForAdmin(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');

  return prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    include: {
      brandTheme: true,
      branches: { orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }] },
      menus: {
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        include: {
          currentVersion: { select: { version: true, publishedAt: true } },
          categories: {
            orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
            include: {
              items: { orderBy: [{ sortOrder: 'asc' }, { itemCode: 'asc' }] },
            },
          },
        },
      },
    },
  });
}

export function canEdit(role: Parameters<typeof roleAtLeast>[0]): boolean {
  return roleAtLeast(role, 'EDITOR');
}

export { isValidPublicId };

// --- Working hours ---------------------------------------------------------

/**
 * Sets opening hours for the business, or for one of its branches.
 *
 * Hours are the one piece of contact data that goes stale fastest — Ramadan,
 * a public holiday, a kitchen closing early — so this is a MANAGER-level
 * operation that writes an audit entry naming what changed, and nothing more:
 * it deliberately touches no other field on the record.
 *
 * `null` clears the hours, which is how a business stops publishing a schedule
 * it can no longer keep. That is a real operation, not an error.
 */
export async function updateWorkingHours(
  user: AuthenticatedUser,
  businessId: string,
  target: { kind: 'business' } | { kind: 'branch'; branchId: string },
  hours: WorkingHours | null,
) {
  const context = target.kind === 'branch'
    ? await requireBranchContext(user, businessId, target.branchId, 'MANAGER')
    : await requireTenantContext(user, businessId, 'MANAGER');

  if (target.kind === 'business') {
    const updated = await prisma.business.update({
      where: { id: context.businessId },
      data: { workingHours: hours ?? Prisma.DbNull },
      select: { id: true, publicId: true },
    });

    await recordAudit({
      action: 'business.hours_updated',
      entity: 'business',
      entityId: updated.id,
      businessId: context.businessId,
      userId: user.id,
      metadata: { cleared: hours === null },
    });

    return updated;
  }

  // The branch id arrives from a form, so it is scoped before it is trusted:
  // updateMany with a businessId filter cannot cross a tenant boundary even if
  // the id belongs to somebody else's branch (GOALS I8).
  const result = await prisma.branch.updateMany({
    where: { id: target.branchId, businessId: context.businessId },
    data: { workingHours: hours ?? Prisma.DbNull },
  });

  if (result.count === 0) throw new TenantAccessError();

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: { id: true, publicId: true },
  });

  await recordAudit({
    action: 'branch.hours_updated',
    entity: 'branch',
    entityId: target.branchId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { cleared: hours === null },
  });

  return business;
}

/** Everything the hours editor needs, in one scoped read. */
export async function getHoursForAdmin(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: {
      id: true,
      publicId: true,
      nameAr: true,
      nameEn: true,
      workingHours: true,
      branches: {
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        select: { id: true, key: true, nameAr: true, nameEn: true, workingHours: true },
      },
    },
  });

  return {
    ...business,
    workingHours: parseWorkingHours(business.workingHours),
    branches: business.branches.map((branch) => ({
      ...branch,
      workingHours: parseWorkingHours(branch.workingHours),
    })),
  };
}

/** At most this many dishes are suggested with any one dish. */
export const MAX_PAIRINGS = MAX_LINKS;

/** The tag that marks a dish as new on the menu ("جديد"). */
export const NEW_TAG = 'new';

/**
 * Upsell for one dish: the dishes suggested with it ("complete your meal")
 * and whether it is shown as new.
 *
 * Suggestions are item codes of the same business, validated here: an
 * unknown code, the dish itself, a duplicate or more than MAX_PAIRINGS is
 * refused rather than silently dropped, so the owner sees what happened.
 */
export async function setItemUpsell(
  user: AuthenticatedUser,
  businessId: string,
  input: { itemCode: string; pairsWith: string[]; isNew: boolean },
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const itemCode = input.itemCode.trim().toUpperCase();
  const pairsWith = input.pairsWith.map((code) => code.trim().toUpperCase()).filter(Boolean);

  const item = await prisma.menuItem.findFirst({
    where: { businessId: context.businessId, itemCode },
    select: { id: true, tags: true, pairsWith: true },
  });
  if (!item) throw new ValidationError(`No dish with code ${itemCode}`);

  if (pairsWith.length > MAX_PAIRINGS) {
    throw new ValidationError(`Suggest at most ${MAX_PAIRINGS} dishes`);
  }
  if (new Set(pairsWith).size !== pairsWith.length) {
    throw new ValidationError('A dish is suggested twice');
  }
  if (pairsWith.includes(itemCode)) {
    throw new ValidationError('A dish cannot be suggested with itself');
  }

  if (pairsWith.length > 0) {
    const found = await prisma.menuItem.findMany({
      where: { businessId: context.businessId, itemCode: { in: pairsWith } },
      select: { itemCode: true },
    });
    const missing = pairsWith.filter((code) => !found.some((entry) => entry.itemCode === code));
    if (missing.length > 0) throw new ValidationError(`No dish with code ${missing.join(', ')}`);
  }

  const tags = input.isNew
    ? Array.from(new Set([...item.tags, NEW_TAG]))
    : item.tags.filter((tag) => tag !== NEW_TAG);

  const updated = await prisma.menuItem.update({
    where: { id: item.id },
    // Saved by the restaurant, so these are its own picks, not automatic links.
    data: { pairsWith, tags, pairsAuto: false },
    select: { itemCode: true, pairsWith: true, tags: true },
  });

  await recordAudit({
    action: 'item.upsell_updated',
    entity: 'menu_item',
    entityId: item.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { before: { pairsWith: item.pairsWith, tags: item.tags }, after: { pairsWith, tags } },
  });

  return updated;
}

/**
 * Section layouts on the public menu, one style per category. Only the
 * restaurant's own categories are touched; an unknown style is refused.
 */
/** Turns automatic suggestions on or off for the whole menu. */
export async function setAutoUpsell(user: AuthenticatedUser, businessId: string, enabled: boolean) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const before = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: { autoUpsell: true },
  });
  if (before.autoUpsell === enabled) return false;
  // Switching off also clears the links the menu wrote. The restaurant's own
  // picks are not touched. Both writes succeed or neither does.
  await prisma.$transaction([
    prisma.business.update({ where: { id: context.businessId }, data: { autoUpsell: enabled } }),
    ...(enabled
      ? []
      : [
          prisma.menuItem.updateMany({
            where: { businessId: context.businessId, pairsAuto: true },
            data: { pairsWith: [], pairsAuto: false },
          }),
        ]),
  ]);
  await recordAudit({
    action: 'item.upsell_updated',
    entity: 'business',
    entityId: context.businessId,
    businessId: context.businessId,
    userId: user.id,
    metadata: { autoUpsell: { before: before.autoUpsell, after: enabled } },
  });
  return true;
}

/**
 * Sets a section's role for suggestions. An empty role returns the section to
 * reading its role from its names.
 */
export async function setCategoryRoles(
  user: AuthenticatedUser,
  businessId: string,
  roles: { categoryId: string; role: string | null }[],
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const bad = roles.find((entry) => entry.role !== null && !isSectionRole(entry.role));
  if (bad) throw new ValidationError(`Unknown section role: ${bad.role}`);

  const categories = await prisma.menuCategory.findMany({
    where: { businessId: context.businessId, id: { in: roles.map((entry) => entry.categoryId) } },
    select: { id: true, role: true },
  });
  if (categories.length !== new Set(roles.map((entry) => entry.categoryId)).size) {
    throw new ValidationError('A section does not belong to this restaurant');
  }

  const changed = roles.filter(
    (entry) => (categories.find((category) => category.id === entry.categoryId)?.role ?? null) !== entry.role,
  );
  if (changed.length === 0) return 0;

  await prisma.$transaction(
    changed.map((entry) =>
      prisma.menuCategory.update({ where: { id: entry.categoryId }, data: { role: entry.role } }),
    ),
  );
  await recordAudit({
    action: 'category.display_style_updated',
    entity: 'business',
    entityId: context.businessId,
    businessId: context.businessId,
    userId: user.id,
    metadata: {
      roles: changed.map((entry) => ({
        categoryId: entry.categoryId,
        before: categories.find((category) => category.id === entry.categoryId)?.role ?? null,
        after: entry.role,
      })),
    },
  });
  return changed.length;
}

export async function setCategoryStyles(
  user: AuthenticatedUser,
  businessId: string,
  styles: { categoryId: string; style: string; visible?: boolean }[],
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const bad = styles.find((entry) => !isSectionStyle(entry.style));
  if (bad) throw new ValidationError(`Unknown section style: ${bad.style}`);

  const categories = await prisma.menuCategory.findMany({
    where: { businessId: context.businessId, id: { in: styles.map((entry) => entry.categoryId) } },
    select: { id: true, displayStyle: true, isActive: true },
  });
  if (categories.length !== new Set(styles.map((entry) => entry.categoryId)).size) {
    throw new ValidationError('A section does not belong to this restaurant');
  }

  const current = (categoryId: string) => categories.find((category) => category.id === categoryId);
  // A section the restaurant hides keeps its dishes and its layout; the menu
  // simply does not draw it until it is shown again.
  const changed = styles.filter((entry) => {
    const before = current(entry.categoryId);
    return before?.displayStyle !== entry.style || (entry.visible !== undefined && before?.isActive !== entry.visible);
  });
  if (changed.length === 0) return 0;

  await prisma.$transaction(
    changed.map((entry) =>
      prisma.menuCategory.update({
        where: { id: entry.categoryId },
        data: {
          displayStyle: entry.style,
          ...(entry.visible === undefined ? {} : { isActive: entry.visible }),
        },
      }),
    ),
  );

  await recordAudit({
    action: 'category.display_style_updated',
    entity: 'business',
    entityId: context.businessId,
    businessId: context.businessId,
    userId: user.id,
    metadata: {
      changes: changed.map((entry) => ({
        categoryId: entry.categoryId,
        before: current(entry.categoryId)?.displayStyle,
        after: entry.style,
        visibleBefore: current(entry.categoryId)?.isActive,
        visibleAfter: entry.visible,
      })),
    },
  });

  return changed.length;
}

/**
 * Renames a section and nothing else: its key, order, description and
 * dishes stay as they are. (The full category form rewrites every field, so
 * a rename through it would clear what it did not show.)
 */
export async function renameCategory(
  user: AuthenticatedUser,
  businessId: string,
  categoryId: string,
  names: { nameAr: string; nameEn: string | null },
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const nameAr = names.nameAr.trim();
  if (!nameAr) throw new ValidationError('Enter the section name in Arabic');

  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, ...tenantScope(context) },
    select: { id: true, menuId: true, nameAr: true, nameEn: true },
  });
  if (!category) throw new TenantAccessError('Category not found');

  const clash = await prisma.menuCategory.findFirst({
    where: { menuId: category.menuId, id: { not: category.id }, nameAr },
    select: { id: true },
  });
  if (clash) throw new ValidationError(`A section named “${nameAr}” already exists in this menu`);

  const nameEn = names.nameEn?.trim() || null;
  await prisma.menuCategory.update({ where: { id: category.id }, data: { nameAr, nameEn } });

  await recordAudit({
    action: 'category.updated',
    entity: 'menu_category',
    entityId: category.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: { before: { nameAr: category.nameAr, nameEn: category.nameEn }, after: { nameAr, nameEn } },
  });
}

/** The dish with this code, inside the tenant, or a TenantAccessError. */
export async function itemIdByCode(user: AuthenticatedUser, businessId: string, itemCode: string) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');
  const item = await prisma.menuItem.findUnique({
    where: { businessId_itemCode: { businessId: context.businessId, itemCode: itemCode.trim().toUpperCase() } },
    select: { id: true },
  });
  if (!item) throw new TenantAccessError('Item not found');
  return item.id;
}

/**
 * A code for a new dish, made by the server so it can never be one that
 * already exists. (The builder used to make it in the browser from a count
 * of dishes, which repeats after a delete — and saving under a repeated code
 * overwrote the dish that had it.)
 */
export async function newItemCode(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = `D-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
    const taken = await prisma.menuItem.findUnique({
      where: { businessId_itemCode: { businessId: context.businessId, itemCode: code } },
      select: { id: true },
    });
    if (!taken) return code;
  }
  throw new Error('Could not make a free dish code');
}

/**
 * A stored dish as the raw values the dish form would send, so a form that
 * shows only some fields can be merged over it. Without this, saving from a
 * form without (say) the English description or the tags wrote them back as
 * empty: editing a price in the builder wiped a dish's "new" and "spicy"
 * tags, its English description, ingredients, allergens and order.
 */
export async function itemFormValues(user: AuthenticatedUser, businessId: string, itemCode: string) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const item = await prisma.menuItem.findUnique({
    where: { businessId_itemCode: { businessId: context.businessId, itemCode: itemCode.trim().toUpperCase() } },
    include: { category: { select: { key: true } } },
  });
  if (!item) return null;
  const business = await prisma.business.findUnique({
    where: { id: context.businessId },
    select: { workingHours: true },
  });
  const zone = parseWorkingHours(business?.workingHours)?.timezone ?? 'Asia/Riyadh';
  return {
    itemCode: item.itemCode,
    categoryKey: item.category.key,
    ...discountFieldValues(item, item.currency, zone),
    nameAr: item.nameAr,
    nameEn: item.nameEn ?? '',
    descriptionAr: item.descriptionAr ?? '',
    descriptionEn: item.descriptionEn ?? '',
    price: item.priceMinor === null ? '' : formatMinorAsDecimal(item.priceMinor, item.currency),
    calories: item.calories === null ? '' : String(item.calories),
    servingSizeAr: item.servingSizeAr ?? '',
    servingSizeEn: item.servingSizeEn ?? '',
    ingredientsAr: item.ingredientsAr ?? '',
    ingredientsEn: item.ingredientsEn ?? '',
    allergens: item.allergens,
    tags: item.tags,
    availability: item.availability,
    isFeatured: item.isFeatured,
    sortOrder: String(item.sortOrder),
  } satisfies Record<string, unknown>;
}
