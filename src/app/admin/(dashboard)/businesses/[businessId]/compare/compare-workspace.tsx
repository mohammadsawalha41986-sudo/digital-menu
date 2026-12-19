'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';
import Link from 'next/link';
import { Monitor, Smartphone, Tablet, RotateCw, ExternalLink, Eye } from 'lucide-react';

type Option = { key: string; label: string | null };
export function CompareWorkspace({ businessId, name, live, branches, menus, offers }: {
  businessId: string; name: string; live: boolean; branches: Option[]; menus: Option[]; offers: Option[];
}) {
  const [device, setDevice] = useState('phone');
  const [language, setLanguage] = useState('ar');
  const [branch, setBranch] = useState('');
  const [menu, setMenu] = useState('');
  const [campaign, setCampaign] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState<'both' | 'draft' | 'current'>(live ? 'both' : 'draft');
  const base = new URLSearchParams({ lang: language });
  if (branch) base.set('branch', branch);
  if (menu) base.set('menu', menu);
  const current = new URLSearchParams(base); current.set('published', '1');
  const draft = new URLSearchParams(base); draft.set('draft', '1');
  if (campaign) draft.set('campaign', campaign);
  const url = (query: URLSearchParams) => `/admin/preview/${businessId}?${query}`;
  return <>
    <header className="admin__header"><div><h1 className="admin__title"><AdminText ar={"معاينة ومقارنة"} en={"Preview & compare"} both={"معاينة ومقارنة · Preview & compare"} /></h1>
      <p className="admin__subtitle" dir="auto">{name}<AdminLabel value={" — معاينة خاصة، دون إرسال طلبات أو نشر تغييرات."} /></p></div>
      <Link className="admin__button" href={`/admin/businesses/${businessId}/design`}><AdminText ar={"استوديو التصميم"} en={"Visual Studio"} both={"استوديو التصميم · Visual Studio"} /></Link>
    </header>
    <AdminAttributes><section className="admin__panel noriva-compare" aria-label="Preview controls">
      <div className="noriva-compare__toolbar">
        <AdminAttributes><div className="noriva-compare__seg" aria-label="Device">
          {[{id:'phone', icon:Smartphone,label:'Mobile'},{id:'tablet',icon:Tablet,label:'Tablet'},{id:'desktop',icon:Monitor,label:'Desktop'}].map(({id,icon:Icon,label}) => <button type="button" key={id} aria-pressed={device===id} onClick={()=>setDevice(id)}><Icon size={18}/>{label}</button>)}
        </div></AdminAttributes>
        <AdminAttributes><div className="noriva-compare__seg" aria-label="Comparison mode">
          {live ? <button type="button" aria-pressed={view==='current'} onClick={()=>setView('current')}><AdminLabel value={"الحالي"} /></button> : null}
          <button type="button" aria-pressed={view==='draft'} onClick={()=>setView('draft')}><AdminLabel value={"المسودة"} /></button>
          {live ? <button type="button" aria-pressed={view==='both'} onClick={()=>setView('both')}><AdminLabel value={"مقارنة"} /></button> : null}
        </div></AdminAttributes>
        <button type="button" className="admin__button admin__button--secondary" onClick={()=>setRefresh(n=>n+1)}><RotateCw size={16}/><AdminLabel value={" تحديث"} /></button>
      </div>
      <div className="admin__grid">
        <label className="admin__field"><AdminLabel value={"اللغة · Language"} /><select className="admin__select" value={language} onChange={e=>setLanguage(e.target.value)}><option value="ar"><AdminLabel value={"العربية"} /></option><option value="en"><AdminLabel value={"English"} /></option></select></label>
        <label className="admin__field"><AdminLabel value={"الفرع · Branch"} /><select className="admin__select" value={branch} onChange={e=>{setBranch(e.target.value);setMenu('');}}><option value=""><AdminLabel value={"Default"} /></option>{branches.map(x=><option key={x.key} value={x.key}>{x.label ?? x.key}</option>)}</select></label>
        <label className="admin__field"><AdminLabel value={"القائمة · Menu"} /><select className="admin__select" value={menu} onChange={e=>setMenu(e.target.value)}><option value=""><AdminLabel value={"All / default"} /></option>{menus.map(x=><option key={x.key} value={x.key}>{x.label ?? x.key}</option>)}</select></label>
        <label className="admin__field"><AdminLabel value={"العرض · Campaign"} /><select className="admin__select" value={campaign} onChange={e=>setCampaign(e.target.value)}><option value=""><AdminLabel value={"No simulation"} /></option>{offers.map(x=><option key={x.key} value={x.key}>{x.label ?? x.key}</option>)}</select></label>
      </div>
    </section></AdminAttributes>
    <div className="noriva-compare__frames" data-mode={view}>
      {([{id:'current',label:'النسخة الحالية · Current',query:current},{id:'draft',label:'مسودة التصميم · Draft',query:draft}] as const).filter(frame=>view==='both'||view===frame.id).map(frame=><section key={frame.id} className="admin__panel noriva-compare__frame">
        <div className="admin__panel-head"><h2 className="admin__panel-title"><Eye size={17}/> {frame.label}</h2><Link href={url(frame.query)} target="_blank" rel="noreferrer" className="admin__button admin__button--secondary"><ExternalLink size={15}/><AdminLabel value={" فتح المعاينة"} /></Link></div>
        <iframe title={frame.label} className="noriva-compare__device" data-device={device} key={`${refresh}:${url(frame.query)}`} src={url(frame.query)} />
      </section>)}
    </div>
    <p className="admin__hint"><AdminLabel value={"تُظهر المسودة إعدادات Visual Studio المحفوظة. التغييرات المباشرة خارج محررات المسودات لا يمكن عكسها من هذه الشاشة."} /></p>
  </>;
}
