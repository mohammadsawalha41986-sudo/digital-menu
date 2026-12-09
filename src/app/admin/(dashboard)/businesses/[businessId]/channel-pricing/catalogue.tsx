import Link from 'next/link';
import { SALES_CHANNELS, estimateChannelPricing } from '@/lib/channel-pricing';
import { formatMinorAsDecimal } from '@/lib/money';
import type { getChannelCatalogue, SalesChannel } from '@/server/admin/channel-listings';
import { ListingForm } from './listing-form';

export function ChannelCatalogue({ businessId, channel, catalogue }: {
  businessId: string;
  channel: SalesChannel;
  catalogue: Awaited<ReturnType<typeof getChannelCatalogue>>;
}) {
  const { selected, items, listings } = catalogue;
  const base = `/admin/businesses/${businessId}/channel-pricing`;
  const listing = listings.find((row) => row.channel === channel);
  if (!selected) return <p className="admin__card" lang="ar" dir="rtl">لا توجد أصناف منشورة لإعدادها على قنوات البيع.</p>;
  const currency = selected.currency;
  const money = (value: number | null) => value === null ? '—' : formatMinorAsDecimal(value, currency);

  return (
    <section className="admin__panel" lang="ar" dir="rtl" aria-labelledby="channel-catalogue-title">
      <h2 id="channel-catalogue-title">كتالوج القنوات</h2>
      <p>سعر المنيو الأساسي للصنف المحدد: {money(selected.priceMinor)} {currency}.</p>
      <form action={base} className="admin__card">
        <label className="admin__field">الصنف
          <select name="item" className="admin__select" defaultValue={selected.id}>
            {items.map((item) => <option value={item.id} key={item.id}>{item.nameAr} · {item.itemCode}</option>)}
          </select>
        </label>
        <label className="admin__field">القناة
          <select name="channel" dir="ltr" className="admin__select" defaultValue={channel}>
            {SALES_CHANNELS.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <button type="submit" className="admin__button">عرض الإعداد</button>
      </form>

      <ListingForm key={`${selected.id}/${channel}`} businessId={businessId} itemId={selected.id}
        channel={channel} currency={currency}
        listing={listing && { ...listing, version: listing.updatedAt.toISOString() }} />

      <div className="admin__card" style={{ overflowX: 'auto' }}>
        <Link className="admin__button" href={`${base}/export?channel=${encodeURIComponent(channel)}`} prefetch={false}>
          تنزيل كتالوج {channel} بصيغة CSV
        </Link>
        <table className="admin__table">
          <caption>مقارنة القنوات للصنف المحدد ({currency})</caption>
          <thead><tr><th scope="col">القناة</th><th scope="col">السعر</th><th scope="col">التوفر</th><th scope="col">صافي التحويل</th><th scope="col">هامش المساهمة</th></tr></thead>
          <tbody>
            {SALES_CHANNELS.map((name) => {
              const row = listings.find((listing) => listing.channel === name);
              const estimate = row && estimateChannelPricing({
                ...row, costMinor: selected.costMinor ?? 0,
                commissionRate: row.commissionBps / 100, paymentRate: row.paymentBps / 100, taxOnFeesRate: row.feeTaxBps / 100,
              });
              return <tr key={name}>
                <th scope="row">{name}</th>
                <td>{money(row?.priceMinor ?? null)}</td>
                <td>{row ? row.available ? 'متاح' : 'غير متاح' : 'غير مُعدّ'}</td>
                <td>{money(estimate?.settlementMinor ?? null)}</td>
                <td>{money(selected.costMinor === null ? null : estimate?.contributionMinor ?? null)}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
