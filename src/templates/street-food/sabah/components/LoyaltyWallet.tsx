'use client';

import { useState } from 'react';
import type { PublicProfile } from '@/server/profile/types';
import { formatMinorAsDecimal } from '@/lib/money';
import { currencyUnit } from '../money';
import './loyalty-wallet.css';

type Wallet = {
  balance: number; lifetime: string;
  rewards: { id: string; nameAr: string; nameEn: string | null; points: number; minLifetimePoints: number; eligible: boolean }[];
  tiers: { nameAr: string; nameEn: string | null; threshold: number; reached: boolean }[];
  entries: { id: string; pointsDelta: number; rewardName: string | null; claimCode: string | null; claimedAt: string | null }[];
  claimCode?: string;
};

export function LoyaltyWallet({ publicId, loyalty, isAr, preview }: { publicId?: string; loyalty: NonNullable<PublicProfile['loyalty']>; isAr: boolean; preview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ rewardId: string; requestId: string } | null>(null);
  const t = (ar: string, en: string) => isAr ? ar : en;
  const name = (r: { nameAr: string; nameEn: string | null }) => isAr ? r.nameAr : r.nameEn || r.nameAr;
  const publicRewards = [{ id: 'legacy', nameAr: loyalty.rewardName, nameEn: null, points: loyalty.rewardCost, minLifetimePoints: 0 }, ...(loyalty.rewards ?? [])];
  const rewards = wallet?.rewards ?? publicRewards.map(r => ({ ...r, eligible: false }));
  const tier = wallet?.tiers.filter(x => x.reached).at(-1);
  const next = wallet?.tiers.find(x => !x.reached);
  async function load(rewardId?: string) {
    if (preview || !publicId || busy) return;
    setBusy(true); setError('');
    const request = rewardId ? (pending?.rewardId === rewardId ? pending : { rewardId, requestId: crypto.randomUUID() }) : null;
    if (request) setPending(request);
    try {
      const res = await fetch('/api/loyalty', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ publicId, code: code.trim(), ...request }) });
      if (!res.ok) {
        if (res.status === 403 || res.status === 400) { setPending(null); setWallet(null); }
        throw new Error();
      }
      const data: Wallet = await res.json();
      setWallet(data); setPending(null);
    } catch { setError(t('تعذر فتح المحفظة أو استبدال المكافأة. تحقق من الرمز والرصيد ثم حاول مجددًا.', 'Wallet or reward unavailable. Check your code and balance, then retry.')); }
    finally { setBusy(false); }
  }
  return <section className="noriva-loyalty-wallet" data-noriva-loyalty dir={isAr ? 'rtl' : 'ltr'}>
    <div className="loyalty-head">
      <div><span className="loyalty-eyebrow">★ {t('مكافآتك', 'YOUR REWARDS')}</span><h2>{t('برنامج الولاء والمكافآت', 'Loyalty & rewards')}</h2>
        <p>{loyalty.pointsPerStep} {t('نقطة لكل', 'points per')} {formatMinorAsDecimal(loyalty.spendStepMinor, loyalty.currency)} {currencyUnit(loyalty.currency, isAr)} {t('من الطلب المكتمل', 'on completed orders')}</p><p>{loyalty.rewardCost} {t('نقطة =', 'points =')} {loyalty.rewardName}</p></div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? t('إغلاق','Close') : t('محفظتي والمكافآت','My wallet & rewards')}</button>
    </div>
    {open && <div className="loyalty-body">
      {!wallet ? <form onSubmit={e => { e.preventDefault(); void load(); }}>
        <label>{t('رمز الدخول الخاص من المطعم', 'Private access code from restaurant')}<input type="password" autoComplete="off" value={code} onChange={e => { setCode(e.target.value); setPending(null); }} required minLength={32} maxLength={32} disabled={busy || preview}/></label>
        <button disabled={busy || preview}>{busy ? t('جارٍ التحميل…','Loading…') : t('عرض رصيدي','View my balance')}</button>
        <p>{t('اطلب رمزك من الموظف بعد التحقق من هويتك. لا تشارك الرمز مع أحد.', 'Ask staff for your private code after identity verification. Do not share it.')}</p>
      </form> : <div className="loyalty-balance">
        <span>{t('رصيدك المتاح','Available points')}</span><strong>{wallet.balance}</strong>
        <span>{tier ? name(tier) : t('عضو','Member')} · {t('إجمالي مكتسب','Lifetime earned')}: {wallet.lifetime}</span>
        {next && <><progress value={Math.min(Number(wallet.lifetime), next.threshold)} max={next.threshold}/><span>{t('المستوى التالي','Next tier')}: {name(next)} ({next.threshold})</span></>}
        <div><button disabled={busy || Boolean(pending)} onClick={() => void load()}>{t('تحديث','Refresh')}</button> <button disabled={busy} onClick={() => {setCode(''); setWallet(null); setPending(null); setError('');}}>{t('خروج','Sign out')}</button></div>
      </div>}
      {error && <p role="alert">{error}</p>}
      <h3>{t('المكافآت المتاحة','Available rewards')}</h3>
      <div className="loyalty-rewards">{rewards.map(r => <article key={r.id}><strong>{name(r)}</strong><span>{r.points} {t('نقطة','points')}</span>{r.minLifetimePoints > 0 && <small>{t('يتطلب نقاطًا مكتسبة','Lifetime required')}: {r.minLifetimePoints}</small>}
        {wallet && <button disabled={busy || !r.eligible || Boolean(pending && pending.rewardId !== r.id)} onClick={() => { if (pending || window.confirm(t('هل تريد استبدال هذه المكافأة؟','Redeem this reward?'))) void load(r.id); }}>{r.eligible ? t('استبدال','Redeem') : t('غير مؤهل بعد','Not yet eligible')}</button>}</article>)}</div>
      {!wallet && Boolean(loyalty.tiers?.length) && <p>{t('المستويات','Tiers')}: {loyalty.tiers?.map(x => name(x) + ' (' + x.threshold + ')').join(' · ')}</p>}
      {wallet && <div><h3>{t('سجل النقاط والاستبدال','Points & redemptions')}</h3>{wallet.entries.map(e => <article className="loyalty-entry" key={e.id}><span>{e.rewardName || t('حركة نقاط','Points activity')} · {e.pointsDelta > 0 ? '+' : ''}{e.pointsDelta}</span>{e.claimCode && <><small>{e.claimedAt ? t('تم التسليم','Collected') : t('أرِ هذا الرمز للموظف','Show this code to staff')}</small>{!e.claimedAt && <code>{e.claimCode}</code>}</>}</article>)}</div>}
    </div>}
  </section>;
}
