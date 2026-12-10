import { getCurrentUser } from '@/server/auth/current-user';
import { getChannelExport, isSalesChannel } from '@/server/admin/channel-listings';
import { TenantAccessError } from '@/server/tenancy/context';
import { csvCell } from '@/lib/customers';
import { formatMinorAsDecimal } from '@/lib/money';
import { getEnv } from '@/lib/env';
import { getStorage } from '@/server/storage';
import { resolveMediaUrl } from '@/server/media/url';

export async function GET(request: Request, { params }: { params: Promise<{ businessId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const { businessId } = await params;
  const channel = new URL(request.url).searchParams.get('channel') ?? '';
  if (!isSalesChannel(channel)) return new Response(null, { status: 400 });

  try {
    const listings = await getChannelExport(user, businessId, channel);
    const headers = ['item_code', 'name_ar', 'name_en', 'description_ar', 'description_en', 'category_ar', 'category_en',
      'currency', 'channel_price', 'restaurant_discount', 'available', 'calories', 'allergens', 'image_url'];
    const rows = listings.map(({ item, priceMinor, discountMinor, available }) => [
      item.itemCode, item.nameAr, item.nameEn, item.descriptionAr, item.descriptionEn, item.category.nameAr, item.category.nameEn,
      item.currency, formatMinorAsDecimal(priceMinor, item.currency), formatMinorAsDecimal(discountMinor, item.currency),
      available && item.availability === 'AVAILABLE' ? 'yes' : 'no', item.calories, item.allergens.join('; '),
      item.image ? new URL(resolveMediaUrl(item.image, (key) => getStorage().publicUrl(key)), getEnv().PUBLIC_URL).href : '',
    ]);
    return new Response('\ufeff' + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="asad-channel-catalogue.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    if (error instanceof TenantAccessError) return new Response(null, { status: 404 });
    throw error;
  }
}
