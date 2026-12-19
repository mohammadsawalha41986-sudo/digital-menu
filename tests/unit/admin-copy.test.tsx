import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { selectAdminText } from '@/i18n/admin';
import { AdminAttributes, AdminLabel, AdminLocaleProvider } from '@/app/admin/locale';

describe('NORIVA interface catalog', () => {
  it('translates both directions across real service domains', () => {
    expect(selectAdminText('ar', 'Import a spreadsheet')).toBe('استيراد جدول بيانات');
    expect(selectAdminText('ar', 'Channel settlement calculator')).toBe('حاسبة تسوية القنوات');
    expect(selectAdminText('en', 'إظهار عرض عند فتح المنيو')).toBe('Show an offer on menu opening');
    expect(selectAdminText('en', 'إظهار بانرات بين الأقسام')).toBe('Show banners between sections');
    expect(selectAdminText('en', 'تسجيل إنفاق إعلاني فعلي')).toBe('Record actual advertising spend');
    expect(selectAdminText('ar', 'Current password')).toBe('كلمة المرور الحالية');
    expect(selectAdminText('both', 'إظهار بانرات بين الأقسام')).toBe('إظهار بانرات بين الأقسام');
    expect(selectAdminText('ar', 'Unknown tenant name')).toBe('Unknown tenant name');
  });
  it('localizes text and native attributes without changing submitted names or values', () => {
    const html = renderToStaticMarkup(<AdminLocaleProvider locale="ar">
      <AdminLabel value="Save item" />
      <AdminAttributes><input name="price" defaultValue="37.50" placeholder="Find an item" aria-label="Price" /></AdminAttributes>
      <select name="status" defaultValue="ACTIVE"><option value="ACTIVE"><AdminLabel value="Active" /></option></select>
    </AdminLocaleProvider>);
    expect(html).toContain('حفظ الصنف');
    expect(html).toContain('placeholder="البحث عن صنف"');
    expect(html).toContain('aria-label="السعر"');
    expect(html).toContain('name="price"');
    expect(html).toContain('value="37.50"');
    expect(html).toContain('value="ACTIVE" selected=""');
    expect(html).toContain('نشط');
  });
});
