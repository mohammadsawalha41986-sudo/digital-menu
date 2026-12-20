'use client';

import { AdminAttributes, AdminLabel } from '@/app/admin/locale';

import { startTransition, useActionState } from 'react';
import { saveChannelListingAction } from '@/server/admin/channel-listing-actions';
import type { ActionState } from '@/server/admin/actions';
import { formatMinorAsDecimal } from '@/lib/money';

type Listing = {
  priceMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  fixedPaymentMinor: number;
  commissionBps: number;
  paymentBps: number;
  feeTaxBps: number;
  available: boolean;
  version: string;
};

export function ListingForm({ businessId, itemCode, itemId, channel, currency, listing, draft }: {
  businessId: string;
  itemId: string; itemCode: string;
  channel: string;
  currency: string;
  listing?: Listing;
  draft: boolean;
}) {
  const [state, submit, pending] = useActionState(
    (_state: ActionState, data: FormData) => saveChannelListingAction(businessId, data), {},
  );
  const fields = [
    { name: 'price', label: `سعر القناة (${currency})`, value: listing?.priceMinor, currency },
    { name: 'discount', label: `خصم يتحمله المطعم (${currency})`, value: listing?.discountMinor, currency },
    { name: 'delivery', label: `تكلفة التوصيل (${currency})`, value: listing?.deliveryMinor, currency },
    { name: 'fixedPayment', label: `رسوم الدفع الثابتة (${currency})`, value: listing?.fixedPaymentMinor, currency },
    { name: 'commission', label: 'عمولة القناة (%)', value: listing?.commissionBps, currency: 'SAR' },
    { name: 'payment', label: 'رسوم الدفع النسبية (%)', value: listing?.paymentBps, currency: 'SAR' },
    { name: 'feeTax', label: 'ضريبة العمولة ورسوم الدفع (%)', value: listing?.feeTaxBps, currency: 'SAR' },
  ];

  return (
    <AdminAttributes><form className="admin__card" aria-label="إعداد الصنف في القناة" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      startTransition(() => submit(data));
    }}>
      {draft ? <input type="hidden" name="scope" value="draft" /> : null}
      <input type="hidden" name="itemId" data-preview-key={itemCode} value={itemId} />
      <input type="hidden" name="channel" value={channel} />
      <input type="hidden" name="version" value={listing?.version ?? ''} />
      <p><AdminLabel value={"أدخل الرسوم الفعلية لكل بند. استخدم صفرًا للرسوم التي لا تنطبق."} /></p>
      <div className="admin__cards">
        {fields.map((field) => (
          <label className="admin__field" key={field.name}>{field.label}
            <input name={field.name} className="admin__input" dir="ltr" inputMode="decimal" required
              defaultValue={field.value === undefined ? '' : formatMinorAsDecimal(field.value, field.currency)} />
          </label>
        ))}
      </div>
      {!draft ? <label><input type="checkbox" name="available" defaultChecked={listing?.available ?? true} /><AdminLabel value={" متاح في هذه القناة"} /></label> : null}
      <button className="admin__button" type="submit" disabled={pending}>{pending ? <AdminLabel value={"جارٍ الحفظ…"} /> : <AdminLabel value={"حفظ إعداد القناة"} />}</button>
      {state.error ? <p role="alert">{state.error}</p> : null}
      {state.message ? <p role="status">{state.message}</p> : null}
    </form></AdminAttributes>
  );
}
