import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { FOOD_BUSINESS_TYPES } from '@/server/admin/validation';
import { estimateChannelPricing, SALES_CHANNELS } from '@/lib/channel-pricing';
import { parsePriceToMinor } from '@/lib/money';
import { parseSpreadsheet } from '@/server/import/parse';
import { diffFields } from '@/server/audit/log';

export type SalesChannel = (typeof SALES_CHANNELS)[number];

export function isSalesChannel(value: string): value is SalesChannel {
  return SALES_CHANNELS.some((channel) => channel === value);
}

export class ChannelListingError extends Error {}

async function channelContext(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const business = await prisma.business.findFirst({ where: { id: context.businessId, type: { in: [...FOOD_BUSINESS_TYPES] } }, select: { id: true } });
  if (!business) throw new TenantAccessError();
  return context;
}

const catalogueItem = {
  availability: { not: 'HIDDEN' },
  category: { isActive: true, menu: { status: 'ACTIVE', currentVersionId: { not: null } } },
} satisfies Prisma.MenuItemWhereInput;

const classicsDraftItem = {
  availability: 'HIDDEN',
  category: { menu: { status: 'DRAFT', key: 'asad-classics-draft' } },
} satisfies Prisma.MenuItemWhereInput;

const itemFields = {
  id: true,
  itemCode: true,
  nameAr: true,
  nameEn: true,
  currency: true,
  priceMinor: true,
  costMinor: true,
} satisfies Prisma.MenuItemSelect;

export async function getChannelCatalogue(
  user: AuthenticatedUser,
  businessId: string,
  itemId?: string,
  channel: SalesChannel = SALES_CHANNELS[0],
  draft = false,
) {
  const context = await channelContext(user, businessId);
  const scope = { ...(draft ? classicsDraftItem : catalogueItem), businessId: context.businessId };
  const items = await prisma.menuItem.findMany({ where: scope, select: itemFields, orderBy: [{ nameAr: 'asc' }, { id: 'asc' }] });
  const selected = itemId ? items.find((item) => item.id === itemId) : items[0];
  if (itemId && !selected) throw new ChannelListingError('الصنف غير موجود في الكتالوج المحدد.');

  const listings = selected
    ? await prisma.channelListing.findMany({ where: { itemId: selected.id, item: scope } })
    : [];
  const priceHistory = selected
    ? await prisma.channelPriceHistory.findMany({
      where: { itemId: selected.id, channel, listing: { item: scope } },
      select: { id: true, currency: true, previousMinor: true, priceMinor: true, changedAt: true },
      orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
      take: 20,
    })
    : [];
  const bulkListings = draft ? [] : await prisma.channelListing.findMany({
    where: { channel, item: scope },
    select: { itemId: true, updatedAt: true },
  });
  return { items, selected, listings, priceHistory, bulkListings };
}

export function parseChannelListing(data: FormData, currency: string) {
  function parseField(key: string, currency: string) {
    const value = parsePriceToMinor(String(data.get(key) ?? ''), currency);
    if (value === null) throw new ChannelListingError('أدخل جميع المبالغ والنسب حسب اتفاقية القناة. اكتب صفرًا عند عدم وجود رسم.');
    return value;
  }

  const values = {
    priceMinor: parseField('price', currency),
    discountMinor: parseField('discount', currency),
    deliveryMinor: parseField('delivery', currency),
    fixedPaymentMinor: parseField('fixedPayment', currency),
    commissionBps: parseField('commission', 'SAR'),
    paymentBps: parseField('payment', 'SAR'),
    feeTaxBps: parseField('feeTax', 'SAR'),
    available: data.get('available') === 'on',
  };

  if (!estimateChannelPricing({
    ...values,
    costMinor: 0,
    commissionRate: values.commissionBps / 100,
    paymentRate: values.paymentBps / 100,
    taxOnFeesRate: values.feeTaxBps / 100,
  })) throw new ChannelListingError('تحقق من أن الخصم لا يتجاوز السعر وأن كل نسبة بين صفر و100%.');

  return values;
}

export async function saveChannelListing(user: AuthenticatedUser, businessId: string, data: FormData) {
  const context = await channelContext(user, businessId);
  const channel = String(data.get('channel') ?? '');
  if (!isSalesChannel(channel)) throw new ChannelListingError('اختر قناة بيع معتمدة.');
  const draft = data.get('scope') === 'draft';
  const itemScope = { ...(draft ? classicsDraftItem : catalogueItem), businessId: context.businessId };
  const item = await prisma.menuItem.findFirst({
    where: { ...itemScope, id: String(data.get('itemId') ?? '') },
    select: { id: true, currency: true },
  });
  if (!item) throw new ChannelListingError('الصنف غير موجود في الكتالوج المحدد.');

  const values = parseChannelListing(data, item.currency);
  if (draft) values.available = false;

  const identity = { itemId: item.id, channel };
  const expected = String(data.get('version') ?? '');
  const conflict = 'تغيّر تسعير الصنف في شاشة أخرى. حدّث الصفحة ثم أعد المحاولة.';
  const updatedAt = expected ? new Date(expected) : null;
  if (updatedAt && !Number.isFinite(updatedAt.getTime())) throw new ChannelListingError(conflict);

  try {
    await prisma.$transaction(async (tx) => {
      const previous = await tx.channelListing.findFirst({ where: { ...identity, item: itemScope } });
      if (updatedAt ? previous?.updatedAt.getTime() !== updatedAt.getTime() : previous !== null) {
        throw new ChannelListingError(conflict);
      }

      if (updatedAt) {
        const nextVersion = new Date(Math.max(Date.now(), updatedAt.getTime() + 1));
        const result = await tx.channelListing.updateMany({
          where: { ...identity, updatedAt, item: itemScope },
          data: { ...values, updatedAt: nextVersion },
        });
        if (result.count === 0) throw new ChannelListingError(conflict);
      } else {
        const activeItem = await tx.menuItem.findFirst({ where: { ...itemScope, id: item.id }, select: { id: true } });
        if (!activeItem) throw new ChannelListingError('الصنف غير موجود في الكتالوج المحدد.');
        await tx.channelListing.create({ data: { ...identity, ...values } });
      }

      if (previous?.priceMinor !== values.priceMinor) {
        await tx.channelPriceHistory.create({
          data: {
            ...identity,
            currency: item.currency,
            previousMinor: previous?.priceMinor ?? null,
            priceMinor: values.priceMinor,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          action: 'channel_listing.updated', entity: 'channel_listing', entityId: item.id,
          businessId: context.businessId, userId: user.id,
          metadata: { channel, changes: diffFields(previous ?? {}, values) as Prisma.InputJsonObject },
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ChannelListingError(conflict);
    }
    throw error;
  }
}

export async function getChannelExport(user: AuthenticatedUser, businessId: string, channel: SalesChannel) {
  const context = await channelContext(user, businessId);
  return prisma.channelListing.findMany({
    where: { channel, item: { ...catalogueItem, businessId: context.businessId } },
    orderBy: { item: { itemCode: 'asc' } },
    select: {
      priceMinor: true, available: true, discountMinor: true, updatedAt: true,
      item: { select: {
        itemCode: true, nameAr: true, nameEn: true, descriptionAr: true, descriptionEn: true,
        currency: true, calories: true, allergens: true, availability: true,
        category: { select: { nameAr: true, nameEn: true } },
        image: { select: { sourceUrl: true, storageKey: true } },
      } },
    },
  });
}

/** Updates configured listings together; a stale selection rolls back the whole batch. */
export async function bulkUpdateChannelListings(user: AuthenticatedUser, businessId: string, data: FormData) {
  const context = await channelContext(user, businessId);
  const channel = String(data.get('channel') ?? '');
  const price = String(data.get('price') ?? '').trim();
  const availability = String(data.get('availability') ?? '');
  const selections = data.getAll('listing').map((value) => String(value).split('|'));
  if (!isSalesChannel(channel)) throw new ChannelListingError('اختر قناة بيع معتمدة.');
  const edits = selections.map(([id = '', version = '']) => ({ key: id, version, price, availability }));
  return applyChannelEdits(context, user, channel, 'id', edits);
}

type ChannelEdit = { key: string; version: string; price: string; availability: string };

export async function importChannelListings(user: AuthenticatedUser, businessId: string, data: FormData) {
  const context = await channelContext(user, businessId);
  const channel = String(data.get('channel') ?? '');
  const file = data.get('file');
  if (!isSalesChannel(channel) || !(file instanceof File) || !/\.(csv|xlsx)$/i.test(file.name) ||
      file.size === 0 || file.size > 1_000_000) {
    throw new ChannelListingError('اختر قناة وملف CSV أو XLSX بحجم لا يتجاوز 1 ميغابايت.');
  }
  const sheet = await parseSpreadsheet(new Uint8Array(await file.arrayBuffer()), file.name, { preserveCsvText: true });
  const columns = ['item_code', 'version', 'channel_price', 'available', 'channel'].map((name) => sheet.headers.indexOf(name));
  if (columns.some((column) => column < 0)) throw new ChannelListingError('استخدم نموذج تعديل القناة.');
  const edits = sheet.rows.map((row) => {
    const [key = '', version = '', price = '', available = '', sourceChannel] = columns.map((column) => row[column]?.trim());
    if (sourceChannel !== channel) throw new ChannelListingError('ملف التعديل يخص قناة مختلفة.');
    return { key, version, price, availability: available === 'yes' ? 'available' : available === 'no' ? 'unavailable' : available };
  });
  return applyChannelEdits(context, user, channel, 'itemCode', edits);
}

async function applyChannelEdits(
  context: Awaited<ReturnType<typeof channelContext>>, user: AuthenticatedUser, channel: SalesChannel,
  keyField: 'id' | 'itemCode', edits: ChannelEdit[],
) {
  const byKey = new Map(edits.map((edit) => [edit.key, edit]));
  if (!edits.length || edits.length > 100 || byKey.size !== edits.length ||
      edits.some(({ key, version, price, availability }) => !key || !version || (!price && !availability) ||
        !['', 'available', 'unavailable'].includes(availability))) {
    throw new ChannelListingError('اختر من صنف واحد إلى 100 صنف مختلف وحدد السعر أو التوفر.');
  }
  const itemScope = { ...catalogueItem, businessId: context.businessId };
  const conflict = 'تغير أحد الأصناف المحددة. حدّث الصفحة وأعد المحاولة.';

  return prisma.$transaction(async (tx) => {
    const listings = await tx.channelListing.findMany({
      where: { channel, item: { ...itemScope, [keyField]: { in: [...byKey.keys()] } } },
      include: { item: { select: { id: true, itemCode: true, currency: true } } },
      orderBy: { itemId: 'asc' },
    });
    if (listings.length !== edits.length) throw new ChannelListingError(conflict);
    for (const row of listings) {
      const edit = byKey.get(row.item[keyField]);
      if (!edit || edit.version !== row.updatedAt.toISOString()) throw new ChannelListingError(conflict);
      const { price, availability } = edit;
      const priceMinor = price ? parsePriceToMinor(price, row.item.currency) : row.priceMinor;
      if (priceMinor === null || priceMinor < row.discountMinor || priceMinor > 2_147_483_647) {
        throw new ChannelListingError('تحقق من أن السعر صالح ولا يقل عن الخصم المسجل.');
      }
      const available = availability ? availability === 'available' : row.available;
      if (priceMinor === row.priceMinor && available === row.available) continue;
      const result = await tx.channelListing.updateMany({
        where: { itemId: row.itemId, channel, updatedAt: row.updatedAt, item: itemScope },
        data: { priceMinor, available, updatedAt: new Date(Math.max(Date.now(), row.updatedAt.getTime() + 1)) },
      });
      if (result.count !== 1) throw new ChannelListingError(conflict);
      if (priceMinor !== row.priceMinor) {
        await tx.channelPriceHistory.create({
          data: { itemId: row.itemId, channel, currency: row.item.currency, previousMinor: row.priceMinor, priceMinor },
        });
      }
      await tx.auditLog.create({
        data: {
          action: 'channel_listing.updated', entity: 'channel_listing', entityId: row.itemId,
          businessId: context.businessId, userId: user.id,
          metadata: { channel, operation: 'bulk', changes: diffFields(row, { priceMinor, available }) as Prisma.InputJsonObject },
        },
      });
    }
  });
}
