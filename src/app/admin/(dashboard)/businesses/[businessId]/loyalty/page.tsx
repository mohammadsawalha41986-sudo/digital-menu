
import { AdminAttributes } from '@/app/admin/locale';

import { AdminText, AdminLabel } from '@/app/admin/locale';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { formatMinorAsDecimal } from '@/lib/money';
import { TenantAccessError } from '@/server/tenancy/context';
import { getLoyaltyWorkspace } from '@/server/loyalty/service';
import { redeemLoyaltyAction, saveLoyaltyAction } from '@/server/loyalty/actions';
import { ActionForm } from '../../../components';

export const dynamic = 'force-dynamic';

export default async function LoyaltyPage({ params }: { params: Promise<{ businessId: string }> }) {
  const [{ businessId }, user] = await Promise.all([params, requireUser()]);
  const { currency, program, customers, entries } = await getLoyaltyWorkspace(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const eligible = customers.filter((customer) => program && customer.loyaltyPoints >= program.rewardCost);

  return (
    <>
      <header className="admin__header"><div><h1 className="admin__title"><AdminText ar={"الولاء"} en={"Loyalty"} both={"الولاء · Loyalty"} /></h1><p className="admin__subtitle"><AdminText ar="إدارة المكافآت والرصد الداخلي للنقاط" en="Manage rewards and internal points tracking" both="إدارة المكافآت والرصد الداخلي للنقاط" /></p></div><a className="admin__button admin__button--secondary" href={`/admin/businesses/${businessId}/compare`}><AdminText ar="معاينة المنيو" en="Preview menu" both="معاينة المنيو" /></a></header>
      <AdminAttributes><section className="admin__cards" aria-label="Loyalty summary">
        <div className="admin__card"><span className="admin__metric">{program?.enabled ? <AdminText ar="مفعّل" en="Enabled" both="مفعّل" /> : <AdminText ar="غير مفعّل" en="Disabled" both="غير مفعّل" />}</span><span className="admin__metric-label"><AdminText ar="حالة البرنامج" en="Programme status" both="حالة البرنامج" /></span></div>
        <div className="admin__card"><span className="admin__metric">{customers.length}</span><span className="admin__metric-label"><AdminText ar="حسابات نقاط (آخر 100)" en="Points accounts (latest 100)" both="حسابات نقاط (آخر 100)" /></span></div>
        <div className="admin__card"><span className="admin__metric">{eligible.length}</span><span className="admin__metric-label"><AdminText ar="مؤهلون للمكافأة" en="Eligible for a reward" both="مؤهلون للمكافأة" /></span></div>
        <div className="admin__card"><span className="admin__metric">{entries.length}</span><span className="admin__metric-label"><AdminText ar="آخر حركات النقاط" en="Recent points activity" both="آخر حركات النقاط" /></span></div>
      </section></AdminAttributes>
      <section className="admin__panel" aria-labelledby="loyalty-settings">
        <h2 id="loyalty-settings"><AdminText ar={"برنامج النقاط"} en={"Points programme"} both={"برنامج النقاط · Points programme"} /></h2>
        <p><AdminText ar={"يكتسب العميل النقاط عند اكتمال طلب مرتبط برقم جوال."} en={"Points are earned when an order linked to a phone number is completed."} both={"يكتسب العميل النقاط عند اكتمال طلب مرتبط برقم جوال. · Points are earned when an order linked to a phone number is completed."} /></p>
        <p className="admin__hint"><AdminText ar="إعدادات البرنامج لا تُغيّر الأرصدة القديمة. تُحفظ مباشرة عند الضغط على حفظ؛ منح النقاط عند اكتمال الطلبات التي تدعم المراحل التشغيلية." en="Programme settings do not change existing balances. Changes save immediately; points are awarded when eligible orders are completed." both="إعدادات البرنامج لا تُغيّر الأرصدة القديمة. تُحفظ مباشرة عند الضغط على حفظ؛ منح النقاط عند اكتمال الطلبات التي تدعم المراحل التشغيلية." /></p>
        <ActionForm action={saveLoyaltyAction.bind(null, businessId)} submitLabel="Save loyalty settings" keepValues>
          <label><input type="checkbox" name="enabled" defaultChecked={program?.enabled ?? false} /> <AdminText ar="تفعيل البرنامج" en="Enable programme" both="تفعيل البرنامج · Enable programme" /></label>
          <label className="admin__field"><AdminText ar="الإنفاق لكل دفعة نقاط" en="Spend per points step" both="الإنفاق لكل دفعة نقاط · Spend per points step" /> ({currency})
            <input className="admin__input" name="spendStep" data-currency={currency} inputMode="decimal" required
              defaultValue={program ? formatMinorAsDecimal(program.spendStepMinor, program.currency) : ''} />
          </label>
          <label className="admin__field"><AdminText ar="نقاط لكل دفعة" en="Points per step" both="نقاط لكل دفعة · Points per step" />
            <input className="admin__input" name="pointsPerStep" type="number" min={1} max={1000} required defaultValue={program?.pointsPerStep} />
          </label>
          <label className="admin__field"><AdminText ar="اسم المكافأة" en="Reward name" both="اسم المكافأة · Reward name" />
            <input className="admin__input" name="rewardName" maxLength={120} required defaultValue={program?.rewardName} />
          </label>
          <label className="admin__field"><AdminText ar="النقاط المطلوبة" en="Points required" both="النقاط المطلوبة · Points required" />
            <input className="admin__input" name="rewardCost" type="number" min={1} max={1_000_000} required defaultValue={program?.rewardCost} />
          </label>
        </ActionForm>
      </section>

      {program?.enabled && eligible.length > 0 ? (
        <section className="admin__panel" aria-labelledby="reward-redemption">
          <h2 id="reward-redemption"><AdminText ar={"استبدال النقاط"} en={"Redeem points"} both={"استبدال النقاط · Redeem points"} /></h2>
          <p>{program.rewardName} · {program.rewardCost}<AdminLabel value={" points"} /></p>
          <ActionForm action={redeemLoyaltyAction.bind(null, businessId)} submitLabel="Redeem reward">
            <input type="hidden" name="redemptionId" value={randomUUID()} />
            <label className="admin__field"><AdminText ar="العميل" en="Customer" both="العميل · Customer" />
              <select className="admin__select" name="customerId" required defaultValue="">
                <option value="" disabled><AdminLabel value="Choose a customer" /></option>
                {eligible.map((customer) => (
                  <option key={customer.id} value={customer.id}>{customer.name ?? customer.phone} · {customer.loyaltyPoints}</option>
                ))}
              </select>
            </label>
          </ActionForm>
        </section>
      ) : null}

      <section className="admin__panel admin__table-scroll">
        <table className="admin__table">
          <caption><AdminText ar="آخر حركات النقاط" en="Recent points activity" both="آخر حركات النقاط · Recent points activity" /></caption>
          <thead><tr><th scope="col"><AdminLabel value="Customer" /></th><th scope="col"><AdminLabel value="Points" /></th><th scope="col"><AdminLabel value="Reward" /></th><th scope="col"><AdminLabel value="Date" /></th></tr></thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.customer.name ?? entry.customer.phone}</td>
                <td>{entry.pointsDelta > 0 ? '+' : ''}{entry.pointsDelta}</td>
                <td>{entry.rewardName ?? '—'}</td>
                <td><time dateTime={entry.createdAt.toISOString()}>{entry.createdAt.toLocaleDateString('en-GB', { timeZone: 'Asia/Riyadh' })}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 ? <p><AdminText ar={"لا توجد حركات نقاط."} en={"No points activity yet."} both={"لا توجد حركات نقاط. · No points activity yet."} /></p> : null}
      </section>
    </>
  );
}
