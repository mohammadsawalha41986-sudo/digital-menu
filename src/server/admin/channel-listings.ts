import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { estimateChannelPricing, SALES_CHANNELS } from '@/lib/channel-pricing';
import { parsePriceToMinor } from '@/lib/money';
import { diffFields } from '@/server/audit/log';

export type SalesChannel = (typeof SALES_CHANNELS)[number];

export function isSalesChannel(value: string): value is SalesChannel {
  return SALES_CHANNELS.some((channel) => channel === value);
}

export class ChannelListingError extends Error {}

async function asadContext(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const business = await prisma.business.findFirst({ where: { id: context.businessId, publicId: ASAD_MENU_ID }, select: { id: true } });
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
  const context = await asadContext(user, businessId);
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
  return { items, selected, listings, priceHistory };
}

export async function saveChannelListing(user: AuthenticatedUser, businessId: string, data: FormData) {
  const context = await asadContext(user, businessId);
  const channel = String(data.get('channel') ?? '');
  if (!isSalesChannel(channel)) throw new ChannelListingError('اختر قناة بيع معتمدة.');
  const draft = data.get('scope') === 'draft';
  const itemScope = { ...(draft ? classicsDraftItem : catalogueItem), businessId: context.businessId };
  const item = await prisma.menuItem.findFirst({
    where: { ...itemScope, id: String(data.get('itemId') ?? '') },
    select: { id: true, currency: true },
  });
  if (!item) throw new ChannelListingError('الصنف غير موجود في الكتالوج المحدد.');

  function parseField(key: string, currency: string) {
    const value = parsePriceToMinor(String(data.get(key) ?? ''), currency);
    if (value === null) throw new ChannelListingError('أدخل جميع المبالغ والنسب حسب اتفاقية القناة. اكتب صفرًا عند عدم وجود رسم.');
    return value;
  }

  const values = {
    priceMinor: parseField('price', item.currency),
    discountMinor: parseField('discount', item.currency),
    deliveryMinor: parseField('delivery', item.currency),
    fixedPaymentMinor: parseField('fixedPayment', item.currency),
    commissionBps: parseField('commission', 'SAR'),
    paymentBps: parseField('payment', 'SAR'),
    feeTaxBps: parseField('feeTax', 'SAR'),
    available: !draft && data.get('available') === 'on',
  };

  if (!estimateChannelPricing({
    ...values,
    costMinor: 0,
    commissionRate: values.commissionBps / 100,
    paymentRate: values.paymentBps / 100,
    taxOnFeesRate: values.feeTaxBps / 100,
  })) throw new ChannelListingError('تحقق من أن الخصم لا يتجاوز السعر وأن كل نسبة بين صفر و100%.');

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
  const context = await asadContext(user, businessId);
  return prisma.channelListing.findMany({
    where: { channel, item: { ...catalogueItem, businessId: context.businessId } },
    orderBy: { item: { itemCode: 'asc' } },
    select: {
      priceMinor: true, available: true, discountMinor: true,
      item: { select: {
        itemCode: true, nameAr: true, nameEn: true, descriptionAr: true, descriptionEn: true,
        currency: true, calories: true, allergens: true, availability: true,
        category: { select: { nameAr: true, nameEn: true } },
        image: { select: { sourceUrl: true, storageKey: true } },
      } },
    },
  });
}
