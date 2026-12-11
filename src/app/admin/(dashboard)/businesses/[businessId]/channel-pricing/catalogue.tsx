import Link from 'next/link';
import { SALES_CHANNELS, estimateChannelPricing } from '@/lib/channel-pricing';
import { formatMinorAsDecimal } from '@/lib/money';
import type { getChannelCatalogue, SalesChannel } from '@/server/admin/channel-listings';
import { ActionForm } from '../../../components';
import { bulkUpdateChannelListingsAction, importChannelListingsAction } from '@/server/admin/channel-listing-actions';
import { ListingForm } from './listing-form';

const priceDate = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh',
});

export function ChannelCatalogue({ businessId, channel, catalogue, draft }: {
  businessId: string;
  channel: SalesChannel;
  draft: boolean;
  catalogue: Awaited<ReturnType<typeof getChannelCatalogue>>;
}) {
  const { selected, items, listings, priceHistory } = catalogue;
  const base = `/admin/businesses/${businessId}/channel-pricing`;
  const versions = new Map(catalogue.bulkListings.map((row) => [row.itemId, row.updatedAt.toISOString()]));
  const listing = listings.find((row) => row.channel === channel);
  const currency = selected?.currency ?? '';
  const scopeSwitch = (
    <nav aria-label="نطاق الكتالوج" className="admin__actions">
      <Link href={base} aria-current={draft ? undefined : 'page'}>الكتالوج المنشور</Link>
      <Link href={`${base}?scope=draft`} aria-current={draft ? 'page' : undefined}>مسودات شعبيات أسد</Link>
    </nav>
  );
  if (!selected) return <section className="admin__card" lang="ar" dir="rtl">
    {scopeSwitch}
    <p>{draft ? 'لا توجد مسودات لشعبيات أسد.' : 'لا توجد أصناف منشورة لإعدادها على قنوات البيع.'}</p>
  </section>;
  const money = (value: number | null) => value === null ? '—' : formatMinorAsDecimal(value, currency);

  return (
    <section className="admin__panel" lang="ar" dir="rtl" aria-labelledby="channel-catalogue-title">
      <h2 id="channel-catalogue-title">كتالوج القنوات</h2>
      {scopeSwitch}
      {draft ? <p>أسعار المسودات داخلية. يمكن تفعيل التوفر بعد اعتماد الصنف ونشره.</p> : null}
      <p>سعر المنيو الأساسي للصنف المحدد: {money(selected.priceMinor)} {currency}.</p>
      <form action={base} className="admin__card">
        {draft ? <input type="hidden" name="scope" value="draft" /> : null}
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

      <ListingForm key={`${selected.id}/${channel}/${draft}`} businessId={businessId} itemId={selected.id}
        channel={channel} currency={currency} draft={draft}
        listing={listing && { ...listing, version: listing.updatedAt.toISOString() }} />

      {versions.size ? <details className="admin__card">
        <summary>تعديل جماعي لقناة {channel}</summary>
        <ActionForm action={bulkUpdateChannelListingsAction.bind(null, businessId)} submitLabel="حفظ التعديلات الجماعية">
          <input type="hidden" name="channel" value={channel} />
          <fieldset>
            <legend>الأصناف المُعدّة في القناة</legend>
            {items.filter(({ id }) => versions.has(id)).map((item) => (
              <label key={item.id} className="admin__field">
                <span><input type="checkbox" name="listing" value={`${item.id}|${versions.get(item.id)}`} /> {item.nameAr} · {item.itemCode}</span>
              </label>
            ))}
          </fieldset>
          <label className="admin__field">السعر الجديد بعملة الصنف (اختياري)
            <input name="price" className="admin__input" inputMode="decimal" />
          </label>
          <label className="admin__field">التوفر
            <select name="availability" className="admin__select">
              <option value="">الإبقاء على التوفر الحالي</option>
              <option value="available">متاح</option>
              <option value="unavailable">غير متاح</option>
            </select>
          </label>
        </ActionForm>
        <div className="admin__actions">
          {(['CSV', 'XLSX'] as const).map((format) => (
            <a key={format} href={`${base}/export?channel=${encodeURIComponent(channel)}&purpose=edit&format=${format.toLowerCase()}`} download>
              تنزيل نموذج التعديل {format}
            </a>
          ))}
        </div>
        <ActionForm action={importChannelListingsAction.bind(null, businessId)} submitLabel="استيراد تعديلات القناة">
          <input type="hidden" name="channel" value={channel} />
          <label className="admin__field">ملف تعديل القناة
            <input name="file" type="file" accept=".csv,.xlsx" required />
          </label>
          <p>عدّل السعر أو التوفر (yes / no) في النموذج. احتفظ برمز الصنف والإصدار، واختر حتى 100 صف.</p>
        </ActionForm>
      </details> : null}

      <div className="admin__card" style={{ overflowX: 'auto' }}>
        {!draft ? <div className="admin__actions">
          {(['CSV', 'XLSX'] as const).map((format) => (
            <a key={format} className="admin__button"
              href={`${base}/export?channel=${encodeURIComponent(channel)}&format=${format.toLowerCase()}`} download>
              تنزيل كتالوج {channel} بصيغة {format}
            </a>
          ))}
        </div> : null}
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
                <td>
                  {money(selected.costMinor === null ? null : estimate?.contributionMinor ?? null)}
                  {row?.available && selected.costMinor !== null && estimate && estimate.contributionMinor <= 0
                    ? <span> · دون هامش إيجابي</span> : null}
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      {priceHistory.length > 0 ? (
        <div className="admin__table-scroll">
          <table className="admin__table">
            <caption>سجل أسعار {channel}</caption>
            <thead><tr><th scope="col">التاريخ</th><th scope="col">السعر السابق</th><th scope="col">السعر الجديد</th></tr></thead>
            <tbody>
              {priceHistory.map((change) => (
                <tr key={change.id}>
                  <td><time dateTime={change.changedAt.toISOString()}>{priceDate.format(change.changedAt)}</time></td>
                  <td>{change.previousMinor === null ? '—' : `${formatMinorAsDecimal(change.previousMinor, change.currency)} ${change.currency}`}</td>
                  <td>{formatMinorAsDecimal(change.priceMinor, change.currency)} {change.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
