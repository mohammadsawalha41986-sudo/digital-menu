'use client';

import { useState, type FormEvent } from 'react';
import { estimateChannelPricing, SALES_CHANNELS } from '@/lib/channel-pricing';
import { formatMinorAsDecimal, parsePriceToMinor } from '@/lib/money';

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

export function ChannelCalculator({ currency }: { currency: string }) {
  const [results, setResults] = useState<Partial<Record<(typeof SALES_CHANNELS)[number], Estimate>>>({});
  const [error, setError] = useState('');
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

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const channel = SALES_CHANNELS.find((name) => name === values.get('channel'));
    const amounts = Object.fromEntries(amountFields.map(([key]) => [
      key, parsePriceToMinor(String(values.get(key) ?? ''), currency) ?? Number.NaN,
    ])) as Record<(typeof amountFields)[number][0], number>;
    const rates = Object.fromEntries(rateFields.map(([key]) => [
      key, Number.parseFloat(String(values.get(key) ?? '')),
    ])) as Record<(typeof rateFields)[number][0], number>;
    const estimate = estimateChannelPricing({ ...amounts, ...rates });
    if (!channel || !estimate) {
      setError('تحقق من مبالغ الرسوم ونسبها. مبلغ الخصم يجب ألا يتجاوز السعر.');
      return;
    }

    setError('');
    setResults((previous) => ({ ...previous, [channel]: estimate }));
  }

  return (
    <>
      <form className="admin__card" lang="ar" dir="rtl" onSubmit={calculate} aria-label="حاسبة تسعير القنوات">
        <label className="admin__field">القناة
          <select className="admin__input" name="channel" dir="ltr">{SALES_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</select>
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
        <button type="submit" className="admin__button">احسب وأضف للمقارنة</button>
        {error ? <p role="alert">{error}</p> : null}
      </form>
      {rows.length > 0 ? (
        <div className="admin__card" lang="ar" dir="rtl" style={{ overflowX: 'auto' }}>
          <button type="button" className="admin__button" onClick={exportComparison}>تصدير المقارنة CSV</button>
          <table className="admin__table">
            <caption>مقارنة تقديرات القنوات ({currency})</caption>
            <thead>
              <tr>
                <th scope="col">القناة</th>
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
