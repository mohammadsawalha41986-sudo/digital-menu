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
      <header className="admin__header"><div><h1 className="admin__title">الولاء · Loyalty</h1><p className="admin__subtitle">إدارة المكافآت والرصد الداخلي للنقاط</p></div><a className="admin__button admin__button--secondary" href={`/admin/businesses/${businessId}/compare`}>معاينة المنيو</a></header>
      <section className="admin__cards" aria-label="Loyalty summary">
        <div className="admin__card"><span className="admin__metric">{program?.enabled ? 'مفعّل' : 'غير مفعّل'}</span><span className="admin__metric-label">حالة البرنامج</span></div>
        <div className="admin__card"><span className="admin__metric">{customers.length}</span><span className="admin__metric-label">حسابات نقاط (آخر 100)</span></div>
        <div className="admin__card"><span className="admin__metric">{eligible.length}</span><span className="admin__metric-label">مؤهلون للمكافأة</span></div>
        <div className="admin__card"><span className="admin__metric">{entries.length}</span><span className="admin__metric-label">آخر حركات النقاط</span></div>
      </section>
      <section className="admin__panel" aria-labelledby="loyalty-settings">
        <h2 id="loyalty-settings">برنامج النقاط · Points programme</h2>
        <p>يكتسب العميل النقاط عند اكتمال طلب مرتبط برقم جوال. · Points are earned when an order linked to a phone number is completed.</p>
        <p className="admin__hint">إعدادات البرنامج لا تُغيّر الأرصدة القديمة. تُحفظ مباشرة عند الضغط على حفظ؛ منح النقاط عند اكتمال الطلبات التي تدعم المراحل التشغيلية.</p>
        <ActionForm action={saveLoyaltyAction.bind(null, businessId)} submitLabel="Save loyalty settings" keepValues>
          <label><input type="checkbox" name="enabled" defaultChecked={program?.enabled ?? false} /> تفعيل البرنامج · Enable programme</label>
          <label className="admin__field">الإنفاق لكل دفعة نقاط · Spend per points step ({currency})
            <input className="admin__input" name="spendStep" inputMode="decimal" required
              defaultValue={program ? formatMinorAsDecimal(program.spendStepMinor, program.currency) : ''} />
          </label>
          <label className="admin__field">نقاط لكل دفعة · Points per step
            <input className="admin__input" name="pointsPerStep" type="number" min={1} max={1000} required defaultValue={program?.pointsPerStep} />
          </label>
          <label className="admin__field">اسم المكافأة · Reward name
            <input className="admin__input" name="rewardName" maxLength={120} required defaultValue={program?.rewardName} />
          </label>
          <label className="admin__field">النقاط المطلوبة · Points required
            <input className="admin__input" name="rewardCost" type="number" min={1} max={1_000_000} required defaultValue={program?.rewardCost} />
          </label>
        </ActionForm>
      </section>

      {program?.enabled && eligible.length > 0 ? (
        <section className="admin__panel" aria-labelledby="reward-redemption">
          <h2 id="reward-redemption">استبدال النقاط · Redeem points</h2>
          <p>{program.rewardName} · {program.rewardCost} points</p>
          <ActionForm action={redeemLoyaltyAction.bind(null, businessId)} submitLabel="Redeem reward">
            <input type="hidden" name="redemptionId" value={randomUUID()} />
            <label className="admin__field">العميل · Customer
              <select className="admin__select" name="customerId" required defaultValue="">
                <option value="" disabled>Choose a customer</option>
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
          <caption>آخر حركات النقاط · Recent points activity</caption>
          <thead><tr><th scope="col">Customer</th><th scope="col">Points</th><th scope="col">Reward</th><th scope="col">Date</th></tr></thead>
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
        {entries.length === 0 ? <p>لا توجد حركات نقاط. · No points activity yet.</p> : null}
      </section>
    </>
  );
}
