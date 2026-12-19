'use client';

import { AdminAttributes, AdminLabel } from '@/app/admin/locale';

import { useState, type FormEvent } from 'react';
import { SALES_CHANNELS, type estimateChannelPricing } from '@/lib/channel-pricing';
import { formatMinorAsDecimal } from '@/lib/money';
import { estimateAsadChannelAction } from '@/server/admin/channel-listing-actions';

const amountFields = [
  ['priceMinor', 'سعر القناة'],
  ['discountMinor', 'خصم يتحمله المطعم'],
  ['costMinor', 'تكلفة الصنف'],
  ['deliveryMinor', 'رسوم التوصيل على المطعم'],
  ['fixedPaymentMinor', 'رسوم دفع ثابتة'],
] as const;

const rateFields = [
  ['commissionRate', 'عمولة القناة'],
  ['paymentRate', 'نسبة رسوم الدفع'],
  ['taxOnFeesRate', 'الضريبة على العمولة ورسوم الدفع'],
] as const;

type Estimate = NonNullable<ReturnType<typeof estimateChannelPricing>>;

const resultColumns = [
  ['chargedMinor', 'السعر بعد الخصم'],
  ['commissionMinor', 'العمولة'],
  ['paymentMinor', 'رسوم الدفع'],
  ['feeTaxMinor', 'ضريبة الرسوم'],
  ['settlementMinor', 'صافي التحويل'],
  ['contributionMinor', 'هامش المساهمة'],
] as const;

export function ChannelCalculator({ businessId, currency }: { businessId: string; currency: string }) {
  const [results, setResults] = useState<Partial<Record<(typeof SALES_CHANNELS)[number], Estimate>>>({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const rows = SALES_CHANNELS.flatMap((channel) => {
    const estimate = results[channel];
    return estimate ? [{ channel, estimate }] : [];
  });

  function exportComparison() {
    const data = [
      ['القناة', 'العملة', ...resultColumns.map(([, label]) => label)],
      ...rows.map(({ channel, estimate }) => [
        channel, currency, ...resultColumns.map(([key]) => formatMinorAsDecimal(estimate[key], currency)),
      ]),
    ].map((row) => row.join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'asad-channel-pricing.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      const result = await estimateAsadChannelAction(businessId, data);
      if (!result) {
        setError('تحقق من مبالغ الرسوم ونسبها. مبلغ الخصم يجب ألا يتجاوز السعر.');
        return;
      }
      setResults((previous) => ({ ...previous, [result.channel]: result.estimate }));
    } catch {
      setError('تعذر حساب التسعير. أعد المحاولة.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <AdminAttributes><form className="admin__card" lang="ar" dir="rtl" onSubmit={calculate} aria-label="حاسبة تسعير القنوات">
        <label className="admin__field"><AdminLabel value={"القناة"} /><select className="admin__input" name="channel" dir="ltr">{SALES_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</select>
        </label>
        <div className="admin__cards">
          {amountFields.map(([key, label]) => (
            <label key={key} className="admin__field">{label} ({currency})
              <input className="admin__input" name={key} inputMode="decimal" dir="ltr" required />
            </label>
          ))}
          {rateFields.map(([key, label]) => (
            <label key={key} className="admin__field">{label} (%)
              <input className="admin__input" name={key} dir="ltr" type="number" min="0" max="100" step="0.01" required />
            </label>
          ))}
        </div>
        <button type="submit" className="admin__button" disabled={pending}><AdminLabel value={"احسب وأضف للمقارنة"} /></button>
        {error ? <p role="alert">{error}</p> : null}
      </form></AdminAttributes>
      {rows.length > 0 ? (
        <div className="admin__card" lang="ar" dir="rtl" style={{ overflowX: 'auto' }}>
          <button type="button" className="admin__button" onClick={exportComparison}><AdminLabel value={"تصدير المقارنة الداخلية CSV"} /></button>
          <table className="admin__table">
            <caption><AdminLabel value={"مقارنة تقديرات القنوات ("} />{currency})</caption>
            <thead>
              <tr>
                <th scope="col"><AdminLabel value={"القناة"} /></th>
                {resultColumns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ channel, estimate }) => (
                <tr key={channel}>
                  <th scope="row">{channel}</th>
                  {resultColumns.map(([key]) => <td key={key}>{formatMinorAsDecimal(estimate[key], currency)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
