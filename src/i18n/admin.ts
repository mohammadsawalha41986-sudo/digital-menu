import { translatedAdminCopy } from './admin-copy';
/** Admin preferences are independent of the public QR/menu language. */
export const ADMIN_LOCALE_COOKIE = 'noriva_admin_locale';
export const ADMIN_LOCALE_QUERY = 'ui';
export type AdminLocale = 'ar' | 'en' | 'both';
export function parseAdminLocale(value: unknown): AdminLocale | undefined {
  return value === 'ar' || value === 'en' || value === 'both' ? value : undefined;
}
export function selectAdminText(locale: AdminLocale, value: string): string {
  if (locale === 'both') return value;
  // Only known Arabic/English labels, never split arbitrary business content.
  const key = value.trim();
  const exact = (locale === 'ar' ? AR[key] : undefined) ?? translatedAdminCopy(locale, key);
  if (exact) return value.replace(key, () => exact);
  const parts = key.split(' · ');
  if (parts.length === 2 && parts[0] && parts[1] && /[\u0600-\u06ff]/.test(parts[0]) && /[a-zA-Z]/.test(parts[1]) && !/[\u0600-\u06ff]/.test(parts[1])) {
    return value.replace(key, locale === 'ar' ? parts[0] : parts[1]);
  }
  if (parts.length === 2 && parts[0] && parts[1] && !/[\u0600-\u06ff]/.test(parts[0]) && /[a-zA-Z]/.test(parts[0]) && /[\u0600-\u06ff]/.test(parts[1])) {
    return value.replace(key, locale === 'en' ? parts[0] : parts[1]);
  }
  if (locale === 'en') {
    const reverse = AR_TO_EN.get(key);
    if (reverse) return value.replace(key, () => reverse);
  }
  return value;
}
const AR: Record<string, string> = {
  'Save loyalty settings': 'حفظ إعدادات الولاء', 'Redeem reward': 'استبدال المكافأة',
  'Choose a customer': 'اختر عميلًا', 'Customer': 'العميل', 'Points': 'النقاط', 'Reward': 'المكافأة', 'Date': 'التاريخ',
  'Dishes': 'الأطباق', 'Branches': 'الفروع', 'Menus': 'القوائم', 'Items': 'الأصناف',
  'Active profiles': 'الملفات النشطة', 'Published menus': 'القوائم المنشورة', 'Profile views': 'زيارات المنيو',
  'Active offers · العروض النشطة': 'العروض النشطة', 'QR scans': 'مسح رموز QR',
  'Photo layout': 'عرض الصور', 'Open': 'فتح', 'Needs attention': 'يحتاج إلى متابعة',
  'Recent activity': 'النشاط الأخير', 'No recorded changes yet.': 'لا توجد تغييرات مسجلة بعد.',
  'When': 'الوقت', 'Business': 'المطعم', 'Action': 'الإجراء', 'By': 'بواسطة',
  'Search or jump to…': 'بحث أو انتقال…', 'Search businesses, menus, items…': 'ابحث عن مطعم أو منيو أو صنف…',
  'Search businesses, menus, items': 'البحث عن المطاعم والقوائم والأصناف',
  'Command palette': 'البحث السريع', 'Open businesses': 'فتح المطاعم', 'All profiles': 'جميع الملفات',
  'Create a business': 'إنشاء مطعم', 'Guided setup': 'الإعداد خطوة بخطوة',
  'Open the dashboard': 'فتح لوحة التحكم', 'Open full search': 'فتح البحث الكامل',
  'Open staff': 'فتح الموظفين', 'Open API keys': 'فتح مفاتيح API', 'Open my account': 'فتح حسابي',
  'Go': 'انتقال', 'Category': 'قسم', 'Item': 'صنف', 'Offer': 'عرض', 'File': 'ملف',
  'Dashboard': 'لوحة التحكم', 'Restaurants': 'المطاعم', 'Branch hours': 'ساعات عمل الفروع',
  'Delivery Platforms': 'منصات التوصيل', 'Marketing & Integrations': 'التسويق والتكاملات',
  'Search': 'البحث', 'Staff': 'الموظفون', 'API keys': 'مفاتيح API', 'Account': 'الحساب',
  'Sign out': 'تسجيل الخروج', 'Save': 'حفظ', 'Save changes': 'حفظ التغييرات',
  'Add': 'إضافة', 'Edit': 'تعديل', 'Delete': 'حذف', 'Remove': 'إزالة', 'Cancel': 'إلغاء',
  'Publish': 'نشر', 'Unpublish': 'إلغاء النشر', 'Preview': 'معاينة', 'Upload': 'رفع',
  'Save link': 'حفظ الرابط', 'Key': 'معرّف الملف', 'Title': 'العنوان', 'Kind': 'النوع',
  'Version': 'الإصدار', 'Size': 'الحجم', 'Public': 'عام', 'Actions': 'الإجراءات',
  'Title (Arabic)': 'العنوان (العربية)', 'Title (English)': 'العنوان (الإنجليزية)',
  'Name (Arabic)': 'الاسم (العربية)', 'Name (English)': 'الاسم (الإنجليزية)',
  'Description (Arabic)': 'الوصف (العربية)', 'Description (English)': 'الوصف (الإنجليزية)',
  'Sort order': 'ترتيب العرض', 'PDF file': 'ملف PDF', 'PDF only, up to 25MB': 'ملف PDF فقط، حتى 25 ميغابايت',
  'Show on the public profile': 'إظهار في الصفحة العامة', 'Allow download': 'السماح بالتنزيل',
  'Off means visitors view it in the browser instead.': 'عند تعطيله، يشاهد الزائر الملف في المتصفح فقط.',
  'e.g. main-menu, drinks, price-list': 'مثلاً: main-menu, drinks, price-list',
  'URL': 'الرابط', 'Yes': 'نعم', 'No': 'لا', 'Enabled': 'مفعّل', 'Disabled': 'معطّل',
  'Active': 'نشط', 'Draft': 'مسودة', 'Published': 'منشور', 'Live': 'منشور',
  'Price': 'السعر', 'Status': 'الحالة', 'Image': 'الصورة', 'Name': 'الاسم', 'Description': 'الوصف',
  'Email': 'البريد الإلكتروني', 'Password': 'كلمة المرور', 'Phone': 'الهاتف', 'Address': 'العنوان',
  'Currency': 'العملة', 'Branch': 'الفرع', 'Restaurant': 'المطعم', 'Menu': 'المنيو',
  'Create digital menu': 'إنشاء منيو إلكتروني', 'Detailed form': 'نموذج مفصل',
  'Search or jump…': 'ابحث أو انتقل…', 'Search or jump...': 'ابحث أو انتقل…',
};

const AR_TO_EN = new Map(Object.entries(AR).map(([en, ar]) => [ar, en]));
