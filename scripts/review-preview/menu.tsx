import React from 'react';
import { createRoot } from 'react-dom/client';
import SabahApp, { type SabahAppProps } from '../../src/templates/street-food/sabah/SabahApp';
import { readStorefrontConfig } from '../../src/templates/street-food/sabah/storefront-config';
import { getNorivaV5Theme } from '../../src/design/noriva-v5-themes';
import type { MenuOffer } from '../../src/templates/street-food/sabah/context';
import type { MenuItem } from '../../src/templates/street-food/sabah/data/menuData';

type Snapshot = {id:string;props:SabahAppProps;tokens:Record<string,string>;count:number;offers:number};
const params=new URLSearchParams(location.search);
const records:Snapshot[]=await fetch('snapshots.json').then(r=>r.json());
const record=records.find(r=>r.id===params.get('id')) ?? records[0]!;
const initial=record.props;
const getEdits=():Record<string,Partial<MenuItem>>=>{try{return JSON.parse(localStorage.getItem('noriva-review-edits:'+record.id)??'{}')}catch{return {}}};
const edits=params.get('mode')==='current'?{}:getEdits();
const items=(initial.menuItems??[]).map(item=>({...item,...edits[item.id],id:item.id,categoryId:item.categoryId}));
const current=params.get('mode')==='current';
const theme=current?undefined:getNorivaV5Theme(params.get('theme')??'classic');
function localDraft<T>(key:string):T|undefined { try{return JSON.parse(localStorage.getItem('noriva-review:'+record.id+':'+key)??'null')??undefined}catch{return undefined} }
const designDraft = !current ? localDraft<Record<string,unknown>>('design') : undefined;
const campaignDraft = !current ? localDraft<{enabled:boolean;popup:boolean;titleAr:string;titleEn:string;descriptionAr:string;dishId:string;slots:string[]}>('campaign') : undefined;
const loyaltyDraft = !current ? localDraft<{enabled:boolean;spendStep:number;pointsPerStep:number;rewardCost:number;rewardName:string}>('loyalty') : undefined;
const simulation=!current&&(campaignDraft?.enabled||params.get('campaign')==='1');
const sample=items.find(item=>item.id===campaignDraft?.dishId&&item.image)??items.find(item=>item.image&&!item.isUnavailable)??items[0];
const sampleOffer: MenuOffer | undefined=simulation&&sample?{
  key:'review-example',placement:'BANNER',titleAr:campaignDraft?.titleAr||'معاينة عرض — '+sample.nameAr,titleEn:campaignDraft?.titleEn||'Preview campaign — '+sample.nameEn,
  descriptionAr:(campaignDraft?.descriptionAr||'')+' — عرض تجريبي للمعاينة فقط، غير منشور.',descriptionEn:'Sample visual campaign only. Not an active promotion or discount.',
  image:sample.image,price:sample.price,
}:undefined;
const offers=sampleOffer?[sampleOffer,...(initial.offers??[])]:initial.offers??[];
const config=readStorefrontConfig({...initial.storefrontConfig,...(!current?{themePreset:theme?.key??initial.storefrontConfig?.themePreset,offerPopupEnabled:simulation&&(campaignDraft?.popup??true),promotionBannersEnabled:simulation,promotionBannerSlots:simulation?{'review-example':campaignDraft?.slots??['after-hero','after-menu']}:initial.storefrontConfig?.promotionBannerSlots, ...theme?{categoryStyle:theme.layout.categoryStyle,cardStyle:theme.layout.cardStyle,buttonStyle:theme.layout.buttonStyle}:{} ,...designDraft }: {})});
const tokens={...record.tokens};
if(theme){
  const map:Record<string,string>={colorPrimary:'--brand-color-primary',colorSecondary:'--brand-color-secondary',colorAccent:'--brand-color-accent',colorBackground:'--brand-color-background',colorSurface:'--brand-color-surface',colorText:'--brand-color-text',colorMuted:'--brand-color-muted',colorBorder:'--brand-color-border',menuPage:'--brand-menu-page',menuCard:'--brand-menu-card',menuPrice:'--brand-menu-price',menuSale:'--brand-menu-sale'};
  for(const [key,value] of Object.entries(theme.colors)) if(map[key]) tokens[map[key]!]=value;
}
const designColors:Record<string,string>={colorPrimary:'--brand-color-primary',colorAccent:'--brand-color-accent',menuPage:'--brand-menu-page',menuCard:'--brand-menu-card',menuPrice:'--brand-menu-price'};
for(const [key,token] of Object.entries(designColors)){const v=designDraft?.[key];if(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))tokens[token]=v;}
const layout=designDraft?.imageLayout;
const lang=params.get('lang')==='en'?'en':'ar';
document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
document.addEventListener('click',event=>{
  const a=(event.target as Element)?.closest?.('a');
  if(!a)return;
  const href=a.getAttribute('href')??'';
  if(href.startsWith('#'))return;
  event.preventDefault();
  // All external links, ordering, contact and public navigation are disabled in the review.
},true);
document.addEventListener('submit',event=>event.preventDefault(),true);
window.open=()=>null;
const root=document.getElementById('root')!;
createRoot(root).render(<div data-profile-root data-template="street-food" data-variant="a" data-locale={lang} style={tokens as React.CSSProperties}>
  <SabahApp {...initial} key={record.id+params.toString()} preview publicId={record.id} initialLang={lang}
    menuItems={items} offers={offers} offersRefreshAt={null}
    loyalty={loyaltyDraft ? (loyaltyDraft.enabled?{spendStepMinor:Math.round(Number(loyaltyDraft.spendStep)*100),pointsPerStep:Number(loyaltyDraft.pointsPerStep),rewardCost:Number(loyaltyDraft.rewardCost),rewardName:loyaltyDraft.rewardName+' (معاينة)',currency:'SAR'}:undefined):initial.loyalty}
    storefrontConfig={config} tone={theme?.tone??initial.tone}
    imageShape={theme?.layout.imageShape??initial.imageShape}
    imageLayout={layout==='grid'||layout==='list'||layout==='large'?layout:theme?({a:'grid',b:'list',c:'large'} as const)[theme.layout.defaultVariant]:initial.imageLayout}
    brandColors={theme?{colorPrimary:theme.colors.colorPrimary,colorAccent:theme.colors.colorAccent}:initial.brandColors}
    customColors={designDraft?{...initial.customColors,page:!!designDraft.menuPage,card:!!designDraft.menuCard,price:!!designDraft.menuPrice}:theme?{page:false,card:false,price:false}:initial.customColors}/>
</div>);
