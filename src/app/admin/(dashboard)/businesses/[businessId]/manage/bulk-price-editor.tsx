'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';
import { bulkDishPricingAction } from '@/server/admin/bulk-dish-prices';
import { formatMinorAsDecimal } from '@/lib/money';

type Props = {
  businessId: string;
  items: { id: string; code:string; version: string }[];
  onSaved: () => void;
};

export function BulkPriceEditor({ businessId, items, onSaved }: Props) {
  const [kind, setKind] = useState<'percent' | 'fixed'>('percent');
  const [amount, setAmount] = useState('');
  const [rows, setRows] = useState<Awaited<ReturnType<typeof bulkDishPricingAction>>['rows']>();
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(confirmed: boolean) {
    setPending(true);
    setNotice('');
    try {
      const response = await bulkDishPricingAction(businessId, items.map(({id,version})=>({id,version})), { kind, amount }, confirmed);
      if (response.error) { setRows(undefined); setNotice(response.error); }
      else if (confirmed) {
        setRows(undefined);
        setNotice('تم حفظ الأسعار · Prices saved');
        onSaved();
      } else setRows(response.rows);
    } finally {
      setPending(false);
    }
  }

  return <details data-price-codes={JSON.stringify(items.map(i=>i.code))}>
    <summary><AdminText ar={"تعديل السعر جماعيًا"} en={"Bulk base prices"} both={"تعديل السعر جماعيًا · Bulk base prices"} /></summary>
    <div className="admin__form">
      <label><AdminLabel value={"طريقة التعديل · Change type"} /><select className="admin__select" value={kind} disabled={pending}
          onChange={(event) => { setRows(undefined); setKind(event.target.value === 'fixed' ? 'fixed' : 'percent'); }}>
          <option value="percent"><AdminText ar={"نسبة مئوية"} en={"Percentage"} both={"نسبة مئوية · Percentage"} /></option>
          <option value="fixed"><AdminText ar={"مبلغ ثابت"} en={"Fixed amount"} both={"مبلغ ثابت · Fixed amount"} /></option>
        </select>
      </label>
      <label><AdminLabel value={"التغيير (+/−) · Adjustment"} /><input className="admin__input" value={amount} disabled={pending} placeholder="+5 / -5"
          onChange={(event) => { setRows(undefined); setAmount(event.target.value); }} />
      </label>
      <button type="button" className="admin__button admin__button--secondary"
        disabled={pending || !amount.trim()} onClick={() => void submit(false)}><AdminLabel value={"معاينة الأسعار · Preview prices"} /></button>
      {rows && <>
        <p><AdminText ar={"نطاق التعديل: أسعار المنيو الأساسية للأصناف المختارة"} en={"Scope: selected base menu prices"} both={"نطاق التعديل: أسعار المنيو الأساسية للأصناف المختارة · Scope: selected base menu prices"} /></p>
        <ul>{rows.map(({ id, nameAr, priceMinor, next, currency }) => <li key={id}>
          {nameAr} · {formatMinorAsDecimal(priceMinor ?? 0, currency)} → {formatMinorAsDecimal(next, currency)} {currency}
        </li>)}</ul>
        <button type="button" className="admin__button" disabled={pending} onClick={() => void submit(true)}><AdminLabel value={"اعتماد الأسعار · Confirm prices"} /></button>
      </>}
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>;
}
