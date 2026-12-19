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
const simulation=!current&&params.get('campaign')==='1';
const sample=items.find(item=>item.image&&!item.isUnavailable)??items[0];
const sampleOffer: MenuOffer | undefined=simulation&&sample?{
  key:'review-example',placement:'BANNER',titleAr:'معاينة عرض — '+sample.nameAr,titleEn:'Preview campaign — '+sample.nameEn,
  descriptionAr:'عرض تجريبي للمعاينة فقط، غير منشور ولا يمثل خصماً فعلياً.',descriptionEn:'Sample visual campaign only. Not an active promotion or discount.',
  image:sample.image,price:sample.price,
}:undefined;
const offers=sampleOffer?[sampleOffer,...(initial.offers??[])]:initial.offers??[];
const config=readStorefrontConfig({...initial.storefrontConfig,...(!current?{themePreset:theme?.key??initial.storefrontConfig?.themePreset,offerPopupEnabled:simulation,promotionBannersEnabled:simulation, ...theme?{categoryStyle:theme.layout.categoryStyle,cardStyle:theme.layout.cardStyle,buttonStyle:theme.layout.buttonStyle}:{} }: {})});
const tokens={...record.tokens};
if(theme){
  const map:Record<string,string>={colorPrimary:'--brand-color-primary',colorSecondary:'--brand-color-secondary',colorAccent:'--brand-color-accent',colorBackground:'--brand-color-background',colorSurface:'--brand-color-surface',colorText:'--brand-color-text',colorMuted:'--brand-color-muted',colorBorder:'--brand-color-border',menuPage:'--brand-menu-page',menuCard:'--brand-menu-card',menuPrice:'--brand-menu-price',menuSale:'--brand-menu-sale'};
  for(const [key,value] of Object.entries(theme.colors)) if(map[key]) tokens[map[key]!]=value;
}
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
const root=document.getElementById('root')!;
createRoot(root).render(<div data-profile-root data-template="street-food" data-variant="a" data-locale={lang} style={tokens as React.CSSProperties}>
  <SabahApp {...initial} key={record.id+params.toString()} preview publicId={record.id} initialLang={lang}
    menuItems={items} offers={offers} offersRefreshAt={null}
    storefrontConfig={config} tone={theme?.tone??initial.tone}
    imageShape={theme?.layout.imageShape??initial.imageShape}
    imageLayout={theme?({a:'grid',b:'list',c:'large'} as const)[theme.layout.defaultVariant]:initial.imageLayout}
    brandColors={theme?{colorPrimary:theme.colors.colorPrimary,colorAccent:theme.colors.colorAccent}:initial.brandColors}
    customColors={theme?{page:false,card:false,price:false}:initial.customColors}/>
</div>);
