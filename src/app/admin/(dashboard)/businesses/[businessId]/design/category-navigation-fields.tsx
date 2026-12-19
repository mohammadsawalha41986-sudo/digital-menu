'use client';
import { AdminText } from '@/app/admin/locale';
import { CATEGORY_NAV_MODES, type CategoryNavigation } from '@/templates/street-food/sabah/category-navigation';

const modes = [
 ['حسب القالب الحالي','Current template'], ['دوائر أفقية','Circular rail'], ['مربعات أفقية','Square rail'],
 ['بطاقات مستطيلة','Landscape cards'], ['شبكة مصورة','Image grid'], ['تبويبات نصية','Text tabs'],
 ['قائمة عمودية','Vertical list'], ['أيقونات','Icon rail'],
] as const;
export function CategoryNavigationFields({ config, live = false }: {config: CategoryNavigation; live?: boolean}) {
  return <fieldset className="admin__panel">
    <legend><AdminText ar="تصميم تصفح الأقسام" en="Category Navigation Designer" both="تصميم تصفح الأقسام · Category Navigation Designer" /></legend>
    <input type="hidden" name="categoryNavigationSettings" value="1" />
    <p className="admin__hint"><AdminText ar={live ? "اختر طريقة مستقلة لكل جهاز ثم احفظ لنشرها مباشرة." : "اختر طريقة مستقلة عن القالب لكل جهاز. احفظ المسودة لمعاينتها قبل النشر."} en={live ? "Choose layouts by device and save to publish them directly." : "Choose independent layouts by device. Save the draft to preview before publishing."} /></p>
    <div className="admin__grid">
      {([['mobile','الجوال','Mobile'],['tablet','اللوحي','Tablet'],['desktop','الكمبيوتر','Desktop']] as const).map(([key,ar,en]) => <label key={key} className="admin__field">
        <AdminText ar={ar} en={en} both={ar+' · '+en} />
        <select className="admin__select" name={'categoryNav:'+key} defaultValue={config[key]}>
          {CATEGORY_NAV_MODES.map((mode,i)=><option key={mode} value={mode}>{modes[i]?.[0] ?? mode} · {modes[i]?.[1] ?? mode}</option>)}
        </select>
      </label>)}
      <label className="admin__field"><AdminText ar="موضع تصفح الأقسام" en="Category placement"/>
      <select className="admin__select" name="categoryNav:position" defaultValue={config.position}>
        <option value="menu">أعلى المنيو · Menu top</option><option value="after-hero">أسفل السلايدر · After hero</option><option value="before-hero">أعلى السلايدر · Before hero</option>
      </select></label>
      {([['size','حجم الصورة','Image size',40,120],['gap','المسافة','Gap',4,32],['radius','استدارة البطاقة','Radius',0,32],['fontSize','حجم الخط','Font size',11,18],['borderWidth','سماكة الإطار','Border width',0,4],['columnsMobile','أعمدة الجوال','Mobile columns',1,4],['columnsTablet','أعمدة اللوحي','Tablet columns',2,6],['columnsDesktop','أعمدة الكمبيوتر','Desktop columns',2,8]] as const).map(([key,ar,en,min,max])=><label key={key} className="admin__field"><AdminText ar={ar} en={en}/><input className="admin__input" name={'categoryNav:'+key} type="number" min={min} max={max} defaultValue={config[key]}/></label>)}
      {([['background','الخلفية','Background'],['text','النص','Text'],['border','الإطار','Border'],['active','القسم المحدد','Active category']] as const).map(([key,ar,en])=><label key={key} className="admin__field"><AdminText ar={ar} en={en}/><input className="admin__input" name={'categoryNav:'+key} defaultValue={config[key]??''} placeholder="#RRGGBB / Auto" pattern="#[0-9a-fA-F]{6}"/></label>)}
    </div>
    {([['sticky','تثبيت شريط الأقسام','Sticky rail'],['directory','عرض شبكة الأقسام الإضافية','Additional category directory'],['title','إظهار عنوان تصفح الأقسام','Show heading'],['images','إظهار الصور','Show photos'],['names','إظهار الأسماء','Show labels'],['counts','إظهار عدد الأصناف','Show dish counts'],['all','إظهار جميع الأقسام','Show all'],['shadow','ظلال خفيفة','Soft shadow']] as const).map(([key,ar,en])=><label key={key} className="admin__field"><span><input type="checkbox" name={'categoryNav:'+key} defaultChecked={config[key]}/> <AdminText ar={ar} en={en} both={ar+' · '+en}/></span></label>)}
  </fieldset>;
}
