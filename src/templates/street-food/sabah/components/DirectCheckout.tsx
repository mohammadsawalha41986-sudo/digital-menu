'use client';

import { useRef, useState } from 'react';
import { formatMinorAsDecimal } from '@/lib/money';
import type { DirectOrderPolicy } from '@/lib/direct-order';
import type { CheckoutQuoteRequest } from '@/server/checkout/quote';

interface Quote {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  deliveryMinor: number;
  totalMinor: number;
  currency: string;
  etaMinutes?: number | null;
}

const messages: Record<string, [string, string]> = {
  DELIVERY_UNAVAILABLE: ['خدمة التوصيل غير متاحة لهذا الموقع.', 'Delivery is unavailable for this address.'],
  DELIVERY_LOCATION_REQUIRED: ['حدّد موقع التوصيل.', 'Choose the delivery location.'],
  DELIVERY_CLOSED: ['الفرع خارج أوقات التوصيل.', 'The branch is outside its delivery hours.'],
  DELIVERY_MINIMUM: ['قيمة السلة أقل من الحد الأدنى للتوصيل.', 'The order is below the delivery minimum.'],
  INVALID_CHOICES: ['راجع خيارات الأصناف المطلوبة.', 'Review the required dish options.'],
  ITEM_UNAVAILABLE: ['أحد الأصناف غير متاح الآن. حدّث السلة.', 'A dish is no longer available. Update the cart.'],
  QUOTE_CHANGED: ['تغيّر الإجمالي. اطلب تسعيرًا جديدًا.', 'The total changed. Request a new quote.'],
  NETWORK: ['تعذّر الاتصال. أعد المحاولة.', 'Connection failed. Try again.'],
  FAILED: ['تعذّر إتمام الطلب. راجع البيانات وأعد المحاولة.', 'Could not place the order. Check the details and retry.'],
};

export function DirectCheckout({ ar, scope, details, policy, validate, onNewOrder }: {
  ar: boolean;
  scope: CheckoutQuoteRequest;
  details: { name: string; phone: string; address: string; apartment: string; notes: string; table: string };
  policy: DirectOrderPolicy;
  validate: () => boolean;
  onNewOrder: () => void;
}) {
  const [payment, setPayment] = useState(policy.paymentMethods[0]);
  const [priced, setPriced] = useState<{ key: string; quote: Quote }>();
  const [error, setError] = useState('');
  const [path, setPath] = useState('');
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const requestId = useRef<string | undefined>(undefined);
  const key = JSON.stringify(scope);
  const quote = priced?.key === key ? priced.quote : undefined;

  async function submit(confirm: boolean) {
    if (inFlight.current || !validate()) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    if (!confirm) {
      setPriced(undefined);
      requestId.current = undefined;
    }
    try {
      if (confirm) requestId.current ??= crypto.randomUUID().replaceAll('-', '');
      const response = await fetch(confirm ? '/api/orders' : '/api/checkout/quote', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(confirm ? {
          publicId: scope.publicId, orderType: scope.orderType, checkout: scope,
          ...details, payment, locale: ar ? 'ar' : 'en',
          expectedTotalMinor: quote?.totalMinor, expectedTaxMinor: quote?.taxMinor,
          expectedDeliveryMinor: quote?.deliveryMinor, expectedDiscountMinor: quote?.discountMinor, requestId: requestId.current,
        } : scope),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409) setPriced(undefined);
        setError(result.code ?? 'FAILED');
      } else if (!confirm) setPriced({ key, quote: result });
      else if (typeof result.trackingPath === 'string' && /^\/m\/[A-Z0-9]+\/track\/[a-zA-Z0-9_-]{32}$/.test(result.trackingPath)) {
        setPath(result.trackingPath);
      } else setError('FAILED');
    } catch {
      setError('NETWORK');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  if (path) return <div className="space-y-2 text-white">
    <p role="status">{ar ? 'استلم المطعم طلبك.' : 'The restaurant received your order.'}</p>
    <a className="underline" href={`${path}?lang=${ar ? 'ar' : 'en'}`}>{ar ? 'متابعة الطلب' : 'Track your order'}</a>
    <button type="button" className="block underline" onClick={onNewOrder}>{ar ? 'طلب جديد' : 'Start a new order'}</button>
  </div>;

  const money = (minor: number) => quote ? `${formatMinorAsDecimal(minor, quote.currency)} ${quote.currency}` : '';
  return <div className="space-y-2 text-white">
    <label className="block text-sm">{ar ? 'الدفع عند الاستلام' : 'Payment on receipt'}
      <select className="block w-full rounded bg-stone-900 p-2" value={payment}
        disabled={pending} onChange={(event) => setPayment(policy.paymentMethods.find((value) => value === event.target.value))}>
        {policy.paymentMethods.map((method) => <option key={method} value={method}>{method === 'CASH'
          ? ar ? 'نقدًا' : 'Cash'
          : ar ? 'بطاقة عند الاستلام' : 'Card on receipt'}</option>)}
      </select>
    </label>
    {quote && <dl className="space-y-1 text-sm" aria-live="polite">
      {[
        [ar ? 'الأصناف بعد الخصم' : 'Items after discounts', quote.subtotalMinor],
        [ar ? 'الخصومات' : 'Discounts', quote.discountMinor],
        [ar ? 'ضريبة مشمولة' : 'Included tax', quote.taxMinor],
        [ar ? 'التوصيل' : 'Delivery', quote.deliveryMinor],
        [ar ? 'الإجمالي النهائي' : 'Final total', quote.totalMinor],
      ].map(([label, value]) => <div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd>{money(Number(value))}</dd></div>)}
      {quote.etaMinutes && <div className="flex justify-between gap-2"><dt>{ar ? 'وقت الوصول التقريبي' : 'Estimated arrival'}</dt><dd>{quote.etaMinutes} {ar ? 'دقيقة' : 'min'}</dd></div>}
    </dl>}
    {error && <p role="alert" className="text-red-200 text-sm">{(messages[error] ?? messages.FAILED)![ar ? 0 : 1]}</p>}
    <button type="button" disabled={pending} onClick={() => void submit(Boolean(quote))}
      className="w-full min-h-11 rounded-xl bg-emerald-700 p-2 font-bold disabled:opacity-60">
      {pending ? ar ? 'جارٍ المعالجة…' : 'Processing…' : quote
        ? ar ? 'تأكيد الطلب' : 'Confirm order'
        : ar ? 'مراجعة الطلب والأسعار' : 'Review order and prices'}
    </button>
  </div>;
}
