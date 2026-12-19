'use client';

import { AdminAttributes, AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import type { CustomerOrderStatus } from '@/generated/prisma/enums';
import { nextOrderStatuses, ORDER_STATUS_LABELS } from '@/lib/order-status';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  forgetCustomerAction,
  optOutCustomerAction,
  setOffersSignupAction,
  setOrderStatusAction,
  type CustomerActionResult,
} from '@/server/admin/customer-actions';

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (action: () => Promise<CustomerActionResult>) =>
    start(async () => {
      const result = await action();
      setNotice(result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error });
      if (result.ok) router.refresh();
    });
  return { pending, notice, run };
}

function Notice({ notice }: { notice: { ok: boolean; text: string } | null }) {
  if (!notice) return null;
  return (
    <span className={`admin__message admin__message--${notice.ok ? 'ok' : 'error'}`} role={notice.ok ? 'status' : 'alert'}>
      {notice.text}
    </span>
  );
}

export function OffersSignupToggle({ businessId, enabled }: { businessId: string; enabled: boolean }) {
  const { pending, notice, run } = useAction();
  return (
    <div className="admin__actions">
      <label className="cu__switch">
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          disabled={pending}
          onChange={(event) => run(() => setOffersSignupAction(businessId, event.target.checked))}
        />
        <span><AdminText ar={"إظهار «اشترك ليصلك جديد العروض» في المنيو"} en={"Show offers sign-up on the menu"} both={"إظهار «اشترك ليصلك جديد العروض» في المنيو · Show offers sign-up on the menu"} /></span>
      </label>
      <Notice notice={notice} />
    </div>
  );
}

export function OrderStatusSelect({ businessId, orderId, status, orderType, asad }: { businessId: string; orderId: string; status: CustomerOrderStatus; orderType: string; asad: boolean }) {
  const { pending, notice, run } = useAction();
  const options = nextOrderStatuses(status, orderType, asad);
  return (
    <>
      <AdminAttributes><select
        className="admin__input cu__status"
        aria-label="حالة الطلب · Order status"
        value={status}
        disabled={pending || options.length === 0}
        onChange={(event) => run(() => setOrderStatusAction(businessId, orderId, event.target.value))}
      >
        {[status, ...options].map((value) => (
          <option key={value} value={value}>
            {ORDER_STATUS_LABELS[value]}
          </option>
        ))}
      </select></AdminAttributes>
      {notice && !notice.ok ? <Notice notice={notice} /> : null}
    </>
  );
}

export function CustomerRowActions({ businessId, customerId, subscribed }: { businessId: string; customerId: string; subscribed: boolean }) {
  const { pending, notice, run } = useAction();
  return (
    <div className="cu__row-actions">
      {subscribed ? (
        <button
          type="button"
          className="admin__button admin__button--secondary"
          disabled={pending}
          onClick={() => run(() => optOutCustomerAction(businessId, customerId))}
        ><AdminLabel value={"إيقاف العروض · Stop offers"} /></button>
      ) : null}
      <button
        type="button"
        className="admin__button admin__button--secondary"
        disabled={pending}
        onClick={() => {
          if (window.confirm('حذف اسم العميل ورقمه نهائياً؟ تبقى طلباته في الإحصائيات بدون بياناته. · Delete this customer’s name and number for good?')) {
            run(() => forgetCustomerAction(businessId, customerId));
          }
        }}
      ><AdminLabel value={"حذف بياناته · Delete data"} /></button>
      {notice && !notice.ok ? <Notice notice={notice} /> : null}
    </div>
  );
}
