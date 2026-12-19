/* Review-only services directory. Operational data is deliberately not fetched. */
export const groups=[
 ['المطاعم والإدارة',[['home','لوحة المطاعم'],['profile','بيانات المطعم'],['branches','الفروع'],['hours','أوقات العمل'],['search','البحث الشامل']]],
 ['إدارة المنيو',[['catalog','الأصناف والأسعار'],['sections','الأقسام'],['menus','القوائم والإصدارات'],['options','الخيارات والإضافات'],['upsell','اقتراحات البيع'],['discounts','الخصومات'],['nutrition','السعرات والحساسية'],['quick','حالة الأصناف']]],
 ['التصميم والمحتوى',[['studio','استوديو التصميم'],['brand','الهوية والألوان'],['template','القوالب'],['banner','بانرات وإعلانات'],['campaign','العروض والحملات'],['media','مكتبة الصور'],['files','الملفات']]],
 ['التشغيل والعملاء',[['orders','الطلبات'],['customers','العملاء'],['loyalty','برنامج الولاء'],['delivery','التوصيل'],['channels','منصات التوصيل'],['channel-pricing','تسعير القنوات']]],
 ['التسويق والنشر',[['marketing','التسويق والتكاملات'],['analytics','الإحصائيات'],['qr','رمز QR وشاشة العرض'],['share','الروابط والمشاركة'],['compare','قبل وبعد'],['review','المراجعة والنشر']]],
 ['الإدارة والبيانات',[['staff','الموظفون والصلاحيات'],['api-keys','مفاتيح API'],['account','الحساب'],['data','الاستيراد والتصدير'],['history','سجل التغييرات'],['health','اكتمال المنيو']]]
];
export const labels=Object.fromEntries(groups.flatMap(g=>g[1]));
export const slots=[['top','أعلى الصفحة'],['after-hero','بعد الصورة الرئيسية'],['after-menu','بعد قائمة الأطباق'],['before-location','قبل الموقع والتواصل'],['bottom','قبل التذييل']];
export function getLocal(id,key,base={}){try{return {...base,...JSON.parse(localStorage.getItem('noriva-review:'+id+':'+key)||'{}')}}catch{return base}}
export function setLocal(id,key,value){localStorage.setItem('noriva-review:'+id+':'+key,JSON.stringify(value))}
const privateText='هذه الخدمة موجودة في النظام الأساسي. المعاينة الخاصة لا تتصل بقاعدة بيانات العملاء أو الطلبات أو الصلاحيات أو الحسابات؛ لا توجد أرقام مختلقة.';
export function renderService(page,r,esc,image,iframe,rerender){
 const p=r.props,info=p.restaurantInfo,id=r.id,items=p.menuItems,cats=p.menuCategories;
 const panel=(title,body)=>`<div class="panel"><h2>${title}</h2>${body}</div>`;
 const hint=(s)=>`<p class="muted">${s}</p>`;
 const list=(cols,rows)=>`<div class="catalog-scroll"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 const go=(page,label)=>`<button class="btn" data-go="${page}" data-id="${id}">${label}</button>`;
 const field=(name,label,value='',type='text')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${type==='number'?'min="0" step="any"':''}></label>`;
 const draftForm=(key,fields,extra='')=>`<form class="settings local-form" data-key="${key}">${fields}${extra}<div class="actions"><button class="btn" type="submit">حفظ مسودة محلية</button><span class="success" role="status"></span></div></form>`;
 const privatePanel=(title,details)=>panel(title,hint(privateText)+`<div class="feature-list">${details.map(x=>`<div><strong>${esc(x)}</strong></div>`).join('')}</div>`);
 const publicFields=(key,fields)=>{const draft=getLocal(id,key);return draftForm(key,fields.map(([n,l,v,t])=>field(n,l,draft[n]??v,t)).join(''))};
 let html='';
 switch(page){
 case 'profile': html=panel('بيانات المطعم',publicFields('profile',[['nameAr','الاسم بالعربية',info.nameAr],['nameEn','الاسم بالإنجليزية',info.nameEn],['phone','رقم الاتصال',info.phone],['whatsappNumber','واتساب',info.whatsappNumber],['addressAr','العنوان',info.addressAr],['sloganAr','الوصف',info.sloganAr]])+hint('المسودة لا تعدل روابط المنيو أو بيانات التشغيل.'));break;
 case 'branches': html=panel('الفروع',list(['اسم الفرع','المعرف'],(p.branches||[]).map(b=>[b.nameAr,b.key]))+hint('البيانات من المنيو العام؛ إنشاء الفرع وربطه وإدارته من النظام المصادق عليه.'));break;
 case 'hours':html=panel('أوقات العمل',publicFields('hours',[['ar','النص العربي',info.openingHoursAr],['en','النص الإنجليزي',info.openingHoursEn]])+hint('ساعات العمل التفصيلية لكل فرع عند الاتصال بالنظام الأساسي.'));break;
 case 'sections':html=panel('تنظيم الأقسام',list(['القسم','الأصناف','نمط العرض'],cats.map(c=>[c.nameAr,items.filter(i=>i.categoryId===c.id).length,c.displayStyle||'تلقائي']))+go('studio','تخصيص شكل الأقسام'));break;
 case 'menus':html=panel('القائمة العامة',list(['القائمة','الأصناف','الأقسام'],[[p.menuKey||'القائمة الرئيسية',items.length,cats.length]])+go('compare','مقارنة المسودة')+hint('الإصدارات التاريخية والاسترجاع محفوظان في النظام الأساسي.'));break;
 case 'options':html=panel('خيارات الأصناف',list(['الصنف','مجموعات الخيارات'],items.filter(i=>i.choices?.length).map(i=>[i.nameAr,i.choices.map(c=>c.nameAr||c.titleAr||c.labelAr||c.id).join('، ')]))+hint('جرّب اختيار الإضافات من المنيو التفاعلي.')+go('studio','معاينة الأصناف'));break;
 case 'upsell':html=panel('البيع الذكي',list(['الصنف','الأصناف المقترحة'],items.filter(i=>i.pairsWith?.length).map(i=>[i.nameAr,i.pairsWith.map(k=>items.find(x=>x.id===k)?.nameAr||k).join('، ')]))+go('studio','تجربة الاقتراحات'));break;
 case 'discounts':html=panel('خصومات الأصناف',list(['الصنف','السعر السابق','السعر الحالي'],items.filter(i=>i.sale).map(i=>[i.nameAr,i.sale.originalPrice,i.price]))+go('campaign','إدارة الحملات'));break;
 case 'nutrition':html=panel('السعرات والحساسيات',list(['الصنف','السعرات','الحساسية'],items.map(i=>[i.nameAr,i.calories??'غير محدد',(i.allergens||[]).join('، ')||'غير محدد'])));break;
 case 'quick':html=panel('إدارة التوفر',list(['الصنف','الحالة'],items.map(i=>[i.nameAr,i.isUnavailable?'غير متاح':'متاح']))+go('catalog','تعديل توفر الأصناف في المسودة'));break;
 case 'brand':case 'template':html=panel('استوديو الهوية والتصميم',hint('جميع القوالب والألوان وخيارات البطاقات والتخطيط متاحة في الاستوديو.')+go('studio','فتح محرر التصميم'));break;
 case 'files':html=privatePanel('إدارة الملفات',['رفع PDF والمستندات','ربط الملفات بالمنيو','إدارة الظهور والتنزيل']);break;
 case 'orders':html=privatePanel('الطلبات',['الطلبات الجديدة والمؤكدة','التحضير والجهاز للتسليم','التوصيل والطلبات المكتملة والإلغاء','حالات الطلب والبحث والفلترة']);break;
 case 'customers':html=privatePanel('إدارة العملاء',['ملف العميل والأرقام المصرح بها','سجل الطلبات والتفضيلات','ربط نقاط الولاء','تصدير البيانات حسب الصلاحيات'])+go('loyalty','برنامج الولاء');break;
 case 'delivery':html=privatePanel('إعدادات التوصيل',['مناطق ونطاق التوصيل','رسوم المسافة','الطلب المباشر والاستلام','مواعيد التوصيل لكل فرع']);break;
 case 'channels':html=panel('منصات التوصيل',hint('الروابط وحالة الربط الفعلية من لوحة القنوات المصادق عليها.'))+privatePanel('إدارة القنوات',['HungerStation','Jahez','Keeta','Noon Food','ToYou','Careem','روابط القنوات واستقلال الفروع']);break;
 case 'channel-pricing':html=panel('تجربة حاسبة سعر القناة',`<div class="settings"><label>سعر المنتج<input id="calc-price" type="number" min="0" value="30"></label><label>عمولة القناة %<input id="calc-commission" type="number" min="0" max="99" value="20"></label><p class="tag" id="calc-result"></p>${hint('مثال حسابي محلي، ليس إعداداً أو قيمة مالية فعلية لأي مطعم.')}</div>`);break;
 case 'marketing':html=privatePanel('الربط والتسويق',['Google Analytics 4','Google Tag Manager','Google Search Console','Meta Pixel','TikTok Pixel','الأحداث غير المالية: زيارات المنيو والتفاعل والاتصال والواتساب'])+hint('لا تتبع للمبيعات أو الإيرادات. لا يتم عرض معرفات أو مفاتيح خاصة هنا.');break;
 case 'analytics':html=privatePanel('الإحصائيات',['زيارات المنيو','تفاعل الأقسام والأصناف','الواتساب والاتصال','مصادر الزيارة والأجهزة والفروع']);break;
 case 'qr':html=panel('رابط المنيو ورمز QR',`<p dir="ltr">${esc(r.url)}</p>${p.qrDataUri?`<img class="qr-preview" src="${esc(p.qrDataUri)}" alt="QR">`:''}`+hint('الرابط الدائم محفوظ. شاشة TV وإعدادات QR المتقدمة في النظام الأساسي.'));break;
 case 'share':html=panel('معاينة ومشاركة',`<p dir="ltr">${esc(r.url)}</p><button id="copy-url" class="btn secondary">نسخ الرابط الدائم</button>`+go('compare','فتح المقارنة'));break;
 case 'review':html=panel('مراجعة الإصدار قبل النشر',hint('جميع التعديلات في هذه المساحة محلية، لا تنشر تغييرات الإنتاج.')+go('compare','مقارنة قبل وبعد'));break;
 case 'staff':html=privatePanel('الموظفون والصلاحيات',['مدير المنصة','مدير المطعم','مشرف الفرع','الصلاحيات المحددة ونطاق البيانات']);break;
 case 'api-keys':html=privatePanel('تكاملات API',['إصدار المفاتيح وإلغاؤها','صلاحيات النطاق','حالة التكامل وسجل الوصول']);break;
 case 'account':html=privatePanel('الحساب',['الملف الشخصي','كلمة المرور','الجلسات وتسجيل الخروج']);break;
 case 'data':html=panel('تصدير لقطة المنيو',`<button id="export-data" class="btn">تصدير الأصناف CSV</button>`+hint('يتضمن البيانات العامة فقط. استيراد Excel وتحديث قاعدة البيانات في النظام الأساسي.'));break;
 case 'history':html=panel('سجل مسودات هذا المتصفح',list(['المسودة','عدد الحقول'],Object.keys(localStorage).filter(k=>k.startsWith('noriva-review:'+id+':')).map(k=>[k.split(':').at(-1),Object.keys(JSON.parse(localStorage.getItem(k)||'{}')).length]))+hint('سجل التدقيق الفعلي محفوظ في النظام الأساسي.'));break;
 case 'health':html=panel('اكتمال البيانات العامة',list(['المؤشر','العدد'],[['الأصناف',items.length],['الصور',items.filter(i=>i.image).length],['بدون صورة',items.filter(i=>!i.image).length],['بدون وصف',items.filter(i=>!i.descriptionAr).length],['بدون سعرات',items.filter(i=>i.calories==null).length]])+go('catalog','مراجعة الأصناف'));break;
 case 'search':html=panel('البحث في الخدمات',`<input id="service-search" type="text" placeholder="ابحث عن خدمة"><div id="service-results" class="feature-list">${Object.entries(labels).map(([k,v])=>go(k,esc(v))).join('')}</div>`);break;
 case 'loyalty':{
  const d=getLocal(id,'loyalty',{enabled:false,spendStep:10,pointsPerStep:1,rewardCost:10,rewardName:'مكافأة تجريبية'});
  html=`<div class="studio">${panel('إعداد برنامج الولاء (مسودة)',draftForm('loyalty',`<label class="check"><input type="checkbox" name="enabled" ${d.enabled?'checked':''}> تفعيل البرنامج في المعاينة</label>`+field('spendStep','الإنفاق لكل دفعة نقاط (ر.س)',d.spendStep,'number')+field('pointsPerStep','النقاط لكل دفعة',d.pointsPerStep,'number')+field('rewardCost','النقاط المطلوبة',d.rewardCost,'number')+field('rewardName','المكافأة',d.rewardName))+hint('القيم أعلاه تجريبية وليست برنامجاً فعلياً معتمداً.')+`<h3>محاكاة اكتساب النقاط</h3><label>قيمة طلب تجريبي <input id="loyalty-spend" type="number" min="0" value="60"></label><p class="tag" id="loyalty-result"></p>`)}<div class="preview-panel"><p class="preview-caption">معاينة بطاقة الولاء للعميل</p>${iframe()}</div></div>`;break}
 case 'campaign':case 'banner':{
  const d=getLocal(id,'campaign',{enabled:false,popup:true,titleAr:'عرض تجريبي',titleEn:'Preview promotion',descriptionAr:'معاينة فقط — غير منشور',dishId:items.find(i=>i.image)?.id,slots:['after-hero','after-menu']});
  html=`<div class="studio">${panel('مصمم الحملات والبانرات',draftForm('campaign',`<label class="check"><input type="checkbox" name="enabled" ${d.enabled?'checked':''}> تفعيل الحملة في المعاينة</label><label class="check"><input type="checkbox" name="popup" ${d.popup?'checked':''}> نافذة عند الدخول</label>`+field('titleAr','العنوان بالعربية',d.titleAr)+field('titleEn','العنوان بالإنجليزية',d.titleEn)+field('descriptionAr','نص الإعلان',d.descriptionAr)+`<label>صورة من أصناف المطعم<select name="dishId">${items.filter(i=>i.image).map(i=>`<option value="${esc(i.id)}" ${i.id===d.dishId?'selected':''}>${esc(i.nameAr)}</option>`).join('')}</select></label><fieldset><legend>مواضع ظهور متعددة</legend>${[...slots,...cats.map(c=>['category:'+c.id,'بعد '+c.nameAr])].map(([k,v])=>`<label class="check"><input type="checkbox" name="slots" value="${esc(k)}" ${d.slots?.includes(k)?'checked':''}> ${esc(v)}</label>`).join('')}</fieldset>`)+hint('تجربة فقط: يمكن تكرار الإعلان في أكثر من مكان. لا يتم نشر عرض حقيقي.'))}<div class="preview-panel"><p class="preview-caption">عرض حي للمكونات</p>${iframe()}</div></div>`;break}
 default:return null;
 }
 return {html,bind(root){
   root.querySelectorAll('.local-form').forEach(form=>form.addEventListener('submit',e=>{
     e.preventDefault();const fd=new FormData(form),key=form.dataset.key;const data=Object.fromEntries(fd);for(const box of form.querySelectorAll('input[type=checkbox]'))if(box.name!=='slots')data[box.name]=box.checked;if(key==='campaign')data.slots=fd.getAll('slots');
     if(key==='loyalty'&&(!data.rewardName?.trim()||![data.spendStep,data.pointsPerStep,data.rewardCost].every(v=>Number(v)>0)||!Number.isInteger(Number(data.pointsPerStep))||!Number.isInteger(Number(data.rewardCost)))){form.querySelector('[role=status]').textContent='أدخل قيماً صحيحة موجبة.';return}
     setLocal(id,key,data);form.querySelector('[role=status]').textContent='حُفظ محلياً';if(['campaign','loyalty'].includes(key))rerender();
   }));
   const q=x=>root.querySelector(x);
   if(q('#loyalty-spend')){const calc=()=>{const d=getLocal(id,'loyalty',{spendStep:10,pointsPerStep:1,rewardCost:10});q('#loyalty-result').textContent=Math.floor(Number(q('#loyalty-spend').value)/Math.max(.01,Number(d.spendStep)))*Number(d.pointsPerStep)+' نقطة تجريبية';};q('#loyalty-spend').oninput=calc;calc()}
   if(q('#calc-price')){const calc=()=>{const x=Number(q('#calc-price').value),c=Number(q('#calc-commission').value);q('#calc-result').textContent=c>=0&&c<100&&x>=0?'الصافي التجريبي: '+(x*(1-c/100)).toFixed(2)+' ر.س':'قيمة غير صالحة'};q('#calc-price').oninput=calc;q('#calc-commission').oninput=calc;calc()}
   if(q('#copy-url'))q('#copy-url').onclick=()=>navigator.clipboard.writeText(r.url);
   if(q('#service-search'))q('#service-search').oninput=e=>{for(const b of q('#service-results').children)b.hidden=!b.textContent.includes(e.target.value)};
   if(q('#export-data'))q('#export-data').onclick=()=>{const csv=[['id','nameAr','price'],...items.map(i=>[i.id,i.nameAr,i.price])].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download=id+'-public-menu.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 }};
}
