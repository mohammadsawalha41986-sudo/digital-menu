
import { CollectionPanel } from '../sections/collection-panel';
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { requireTenantContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { archiveCategoryAction, createCategoryAction, deleteCategoryAction, moveCategoryDishesAction, reorderCategoriesAction, setSectionStylesAction, updateCategoryAction } from '@/server/admin/actions';
import { isSectionStyle, readDeviceSectionStyles, readSectionBannerPosition } from '@/templates/street-food/sabah/section-layout';
import { effectiveRole } from '@/lib/upsell';
import { listMedia } from '@/server/media/service';
import { uploadCategoryCoverAction } from '@/server/admin/media-actions';
import { CategoryWorkspace } from './category-workspace';
import { SectionsForm } from './sections-form';
import { ActionForm } from '../../../components';
import { CategoryNavigationFields } from '../design/category-navigation-fields';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { saveCategoryNavigationAction, saveSectionLayoutAction, saveSectionBannerAction } from '@/server/admin/section-presentation-actions';

export const dynamic = 'force-dynamic';

/**
 * Section layouts: how each section of the menu shows its dishes. A section
 * can look different from the one before it, and `auto` arranges a short
 * section so its row is filled instead of leaving empty space.
 */
export default async function SectionsPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const [media, context] = await Promise.all([listMedia(user, businessId), requireTenantContext(user, businessId)]);
  const images = media.map(({ id, url, originalName, altAr, altEn }) => ({ id, url, label: altAr || altEn || originalName || id }));
  const canEdit = roleAtLeast(context.role, 'EDITOR');
  const canManage = roleAtLeast(context.role, 'MANAGER');
  const sections = business.menus.flatMap((menu) =>
    menu.categories.map((category) => ({
      id: category.id,
      previewKey: category.key, previewMenu: menu.key,
      name: category.nameAr,
      nameEn: category.nameEn,
      dishes: category.items.filter((item) => item.availability !== 'HIDDEN').length,
      active: category.isActive,
      style: isSectionStyle(category.displayStyle) ? category.displayStyle : 'auto',
      // The stored role ('' reads it from the names), and what the names give.
      role: category.role ?? '',
      readRole: effectiveRole(category.role, category.key, category.nameAr, category.nameEn),
    })),
  );

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"إدارة الأقسام"} en={"Category management"} both={"إدارة الأقسام · Category management"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"اختر طريقة عرض كل قسم في المنيو. «تلقائي» يرتّب الأطباق حسب عددها ليملأ العرض بدون فراغات. Choose how each section shows its dishes; Auto fills the row whatever the count."} /></p>
        </div>
        <div className="admin__actions">
          <a
            href={`/m/${business.publicId}`}
            target="_blank"
            rel="noreferrer"
            className="admin__button admin__button--secondary"
          ><AdminText ar={"معاينة المنيو"} en={"Preview"} both={"معاينة المنيو · Preview"} /></a>
        </div>
      </header>
      <CollectionPanel menus={business.menus} businessId={businessId} publicId={business.publicId} settings={business.brandTheme?.storefrontConfig} canManage={canManage} />

      {canManage ? <ActionForm action={saveCategoryNavigationAction.bind(null, businessId)} submitLabel="حفظ ونشر تصفح الأقسام · Publish category navigation" keepValues>
        <CategoryNavigationFields live config={readStorefrontConfig(business.brandTheme?.storefrontConfig).categoryNavigation} />
      </ActionForm> : null}
      {business.menus.map((menu) => (
        <section key={menu.id} data-preview-menu={menu.key} aria-label={menu.titleAr}>
          <h2>{menu.titleAr}{menu.titleEn ? ` · ${menu.titleEn}` : ''}</h2>
          <CategoryWorkspace businessId={businessId} categories={menu.categories.map((category) => ({
            ...category,
            archived: !!category.archivedAt,
            displayStyle: isSectionStyle(category.displayStyle) ? category.displayStyle : 'auto',
            deviceStyles: readDeviceSectionStyles(category.deviceStyles),
            sectionBannerPosition: readSectionBannerPosition(category.sectionBannerPosition),
            saveLayout: saveSectionLayoutAction.bind(null, businessId, category.id),
            saveBanner: saveSectionBannerAction.bind(null, businessId, category.id),
            hasDishPhoto: category.items.some((item) => item.imageMediaId && item.availability !== 'HIDDEN' && item.availability !== 'UNAVAILABLE'),
            items: category.items.map(({ id, nameAr, itemCode }) => ({ id, nameAr, itemCode })),
            save: updateCategoryAction.bind(null, businessId, category.id, business.publicId),
            archive: archiveCategoryAction.bind(null, businessId, category.id, business.publicId, !category.archivedAt),
            remove: deleteCategoryAction.bind(null, businessId, category.id, business.publicId),
          }))}
            images={images} canEdit={canEdit} canManage={canManage}
            create={createCategoryAction.bind(null, businessId, menu.id, business.publicId)}
            reorder={reorderCategoriesAction.bind(null, businessId, menu.id, business.publicId)}
            move={moveCategoryDishesAction.bind(null, businessId, business.publicId)}
            upload={uploadCategoryCoverAction.bind(null, businessId, business.publicId)}
          />
        </section>
      ))}
      <h2><AdminText ar={"شكل الأقسام"} en={"Section layouts"} both={"شكل الأقسام · Section layouts"} /></h2>
      {sections.length === 0 ? (
        <section className="admin__panel">
          <p className="admin__empty"><AdminLabel value={"Add sections to the menu first."} /></p>
        </section>
      ) : (
        <SectionsForm
          sections={sections}
          action={setSectionStylesAction.bind(null, business.id, business.publicId)}
        />
      )}
    </>
  );
}
