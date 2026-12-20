
import { AdminAttributes } from '@/app/admin/locale';

import { AdminText, AdminLabel } from '@/app/admin/locale';
import { randomUUID } from 'node:crypto';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { formatMinorAsDecimal } from '@/lib/money';
import { TenantAccessError } from '@/server/tenancy/context';
import { getLoyaltyWorkspace } from '@/server/loyalty/service';
import { redeemLoyaltyAction, saveLoyaltyAction, walletAdminAction } from '@/server/loyalty/actions';
import { getCatalog } from '@/server/loyalty/wallet';
import { ActionForm } from '../../../components';

export const dynamic = 'force-dynamic';

export default async function LoyaltyPage({ params, searchParams }: { params: Promise<{ businessId: string }>; searchParams: Promise<{ q?: string }> }) {
  const [{ businessId }, user] = await Promise.all([params, requireUser()]);
  const rawSearch = (await searchParams).q;
  const search = typeof rawSearch === "string" ? rawSearch.trim().slice(0, 80) : "";
  const { currency, program, customers, entries } = await getLoyaltyWorkspace(user, businessId, search).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const { rewards, tiers } = await getCatalog(businessId);
  const walletAction = walletAdminAction.bind(null, businessId);
  const catalogFields = (item?: { id: string; nameAr: string; nameEn: string | null; points?: number; threshold?: number; minLifetimePoints?: number; enabled?: boolean }, kind: 'reward' | 'tier' = 'reward') => <>
    <input type="hidden" name="operation" value={kind} />
    {item && <input type="hidden" name="catalogId" value={item.id} />}
    <label className="admin__field">الاسم بالعربية · Arabic name<input className="admin__input" name="nameAr" required maxLength={120} defaultValue={item?.nameAr} /></label>
    <label className="admin__field">الاسم بالإنجليزية · English name<input className="admin__input" name="nameEn" maxLength={120} defaultValue={item?.nameEn ?? ''} /></label>
    <label className="admin__field">{kind === 'reward' ? 'تكلفة المكافأة بالنقاط · Reward points' : 'إجمالي النقاط المكتسبة للمستوى · Lifetime threshold'}<input className="admin__input" name="points" type="number" min={kind === 'reward' ? 1 : 0} max={1000000} required defaultValue={item?.points ?? item?.threshold ?? (kind === 'reward' ? 10 : 0)} /></label>
    {kind === 'reward' && <><label className="admin__field">الحد الأدنى للنقاط المكتسبة تاريخيًا · Minimum lifetime points<input className="admin__input" name="minimum" type="number" min={0} max={1000000} required defaultValue={item?.minLifetimePoints ?? 0} /></label><label><input type="checkbox" name="active" defaultChecked={item?.enabled ?? true} /> متاحة · Active</label></>}
  </>;
  const customerSelect = <label className="admin__field">حساب المحفظة · Wallet account<select className="admin__select" name="customerId" required defaultValue=""><option value="" disabled>اختر العميل · Choose customer</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name ?? c.phone} · {c.loyaltyPoints} نقطة</option>)}</select></label>;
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

      {program && <>
        <section className="admin__panel">
          <h2>كتالوج المكافآت · Reward catalog</h2>
          <p className="admin__hint">المكافأة الأساسية في إعدادات البرنامج تبقى متاحة. أضف مكافآت أخرى لكل مطعم؛ أوقفها دون حذف سجل الاستبدال.</p>
          {rewards.map(reward => <details key={reward.id}><summary>{reward.nameAr} · {reward.points} نقطة · {reward.enabled ? 'متاحة' : 'موقوفة'}</summary><ActionForm action={walletAction} submitLabel="حفظ المكافأة" keepValues>{catalogFields(reward)}</ActionForm></details>)}
          <details open={rewards.length === 0}><summary>إضافة مكافأة جديدة · Add reward</summary><ActionForm action={walletAction} submitLabel="إضافة مكافأة">{catalogFields()}</ActionForm></details>
        </section>
        <section className="admin__panel">
          <h2>مستويات العضوية · Membership tiers</h2>
          <p className="admin__hint">المستوى حسب إجمالي النقاط المكتسبة من الطلبات؛ الاستبدال لا يخفضه.</p>
          {tiers.map(tier => <details key={tier.id}><summary>{tier.nameAr} · {tier.threshold} نقطة</summary><ActionForm action={walletAction} submitLabel="حفظ المستوى" keepValues>{catalogFields(tier, 'tier')}</ActionForm><ActionForm action={walletAction} submitLabel="حذف المستوى"><input type="hidden" name="operation" value="removeTier"/><input type="hidden" name="catalogId" value={tier.id}/></ActionForm></details>)}
          <details open={tiers.length === 0}><summary>إضافة مستوى · Add tier</summary><ActionForm action={walletAction} submitLabel="إضافة مستوى">{catalogFields(undefined, 'tier')}</ActionForm></details>
        </section>
        <section className="admin__panel">
          <h2>محفظة العميل · Customer wallet</h2>
          <p className="admin__hint">تحقق من صاحب رقم الجوال قبل تسليم رمز الدخول الخاص. إصدار رمز جديد يلغي السابق. أول 100 عميل حسب الرصيد؛ ابحث بالاسم أو الهاتف للوصول إلى أي عميل.</p>
          <form method="get" className="admin__form"><label className="admin__field">بحث العملاء<input className="admin__input" name="q" defaultValue={search} maxLength={80} /></label><button type="submit" className="admin__button admin__button--secondary">بحث · Search</button></form>
          <ActionForm action={walletAction} submitLabel="إصدار رمز خاص">{customerSelect}<input type="hidden" name="operation" value="issue"/></ActionForm>
          <details><summary>إلغاء وصول العميل · Revoke access</summary><ActionForm action={walletAction} submitLabel="إلغاء الرمز">{customerSelect}<input type="hidden" name="operation" value="revoke"/></ActionForm></details>
          <details><summary>تعديل رصيد النقاط · Adjust balance</summary><ActionForm action={walletAction} submitLabel="تعديل الرصيد">{customerSelect}<input type="hidden" name="operation" value="adjust"/><input type="hidden" name="requestId" value={randomUUID()}/><label className="admin__field">النقاط (+ أو -)<input className="admin__input" type="number" name="delta" min={-1000000} max={1000000} required/></label><label className="admin__field">سبب التعديل<input className="admin__input" name="reason" maxLength={120} required/></label></ActionForm></details>
          <h3>تسليم المكافأة · Verify redemption</h3>
          <ActionForm action={walletAction} submitLabel="تأكيد التسليم"><input type="hidden" name="operation" value="claim"/><label className="admin__field">رمز الاستبدال من العميل<input className="admin__input" name="claimCode" required maxLength={36}/></label></ActionForm>
        </section>
      </>}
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
                <td>{entry.rewardName ?? entry.note ?? '—'}{entry.claimCode ? <><br/><small>{entry.claimedAt ? 'تم التسليم' : 'بانتظار التسليم'}</small></> : null}</td>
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
