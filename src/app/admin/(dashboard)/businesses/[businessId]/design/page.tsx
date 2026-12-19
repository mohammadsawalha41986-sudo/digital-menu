
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { WelcomeForm } from './welcome-form';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { listMedia } from '@/server/media/service';
import { updateBrandAction, updateTemplateAction } from '@/server/admin/actions';
import { resolveTemplate } from '@/templates/registry';
import { PhotoLayoutPicker } from '../../../photo-layout-picker';
import { BrandForm } from './brand-form';
import { ActionForm } from '../../../components';
import { requireTenantContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { isFoodBusinessType } from '@/server/admin/validation';
import { readStorefrontConfig, STOREFRONT_CONTROLS } from '@/templates/street-food/sabah/storefront-config';
import { STOREFRONT_PRESETS } from '@/templates/street-food/sabah/storefront-presets';
import { StorefrontPreview } from './storefront-preview';
import { saveStorefrontAction } from '@/server/admin/storefront-actions';
import { getVisualStudioWorkspace } from '@/server/admin/visual-studio';
import { listOffersForAdmin } from '@/server/offers/service';
import { NorivaVisualStudio } from './visual-studio-client';

export const dynamic = 'force-dynamic';

/**
 * NORIVA Visual Studio & Brand Design workspace.
 */
export default async function DesignPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const [media, studio, offers] = await Promise.all([
    listMedia(user, business.id),
    getVisualStudioWorkspace(user, business.id),
    listOffersForAdmin(user, business.id),
  ]);
  const logo = media.find((image) => image.id === business.logoMediaId) ?? null;
  const welcome = media.find((image) => image.id === business.welcomeMediaId) ?? null;
  const { definition, variant } = resolveTemplate(business.templateKey, business.variantKey);
  const storefrontConfig = readStorefrontConfig(business.brandTheme?.storefrontConfig);
  const canEditAsadHomepage = isFoodBusinessType(business.type) &&
    roleAtLeast((await requireTenantContext(user, business.id)).role, 'MANAGER');

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"التصميم واستوديو NORIVA"} en={"Design & Visual Studio"} both={"التصميم واستوديو NORIVA · Design & Visual Studio"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"10 قوالب احترافية، ألوان، خطوط، تخطيط، معاينة متعددة الأجهزة، وحفظ المسودات واستعادة الإصدارات لمطعم"} />{' '}
            {business.nameEn ?? business.nameAr}<AdminLabel value={" دون تغيير رابط المنيو أو رمز QR."} /></p>
        </div>
      </header>

      {canEditAsadHomepage ? (
        <div style={{ marginBottom: '1.25rem' }}>
          <NorivaVisualStudio
            businessId={business.id}
            publicId={business.publicId}
            live={studio.live}
            draft={studio.draft}
            hasDraft={studio.hasDraft}
            draftUpdatedAt={studio.draftUpdatedAt}
            publishedVersion={studio.publishedVersion}
            versions={studio.versions}
            promotionOffers={offers.map(({ key, titleAr, state, placement }) => ({ key, titleAr, state, placement }))}
            promotionCategories={Array.from(new Map(business.menus.flatMap(menu => menu.categories)
              .filter(cat => cat.isActive && !cat.archivedAt)
              .map(cat => [cat.key, { key: cat.key, name: cat.nameAr }])).values())}
            legacySectionOrder={business.brandTheme?.sectionOrder ?? []}
            previewBranches={business.branches.filter(branch => branch.isActive && !branch.deletedAt)
              .map(branch => ({ key: branch.key, name: branch.nameAr }))}
          />
        </div>
      ) : null}

      <details open className="admin__panel noriva-legacy-design">
        <summary><AdminText ar={"إعدادات التصميم المتقدمة والمباشرة"} en={"Advanced live settings"} both={"إعدادات التصميم المتقدمة والمباشرة · Advanced live settings"} /></summary>
        <p className="admin__message"><AdminLabel value={"تنبيه: إعدادات هذا القسم تحفظ مباشرة على المنيو المنشور. استخدم استوديو التصميم أعلاه للتعديلات التي تتطلب مسودة ومعاينة."} /></p>
      <div className="design__layout">
        <div className="design__controls">
          {canEditAsadHomepage ? (
            <section className="admin__panel" aria-labelledby="storefront-settings">
              <h2 id="storefront-settings" className="admin__panel-title"><AdminText ar={"واجهة المنيو السريعة"} en={"Quick Homepage Toggles"} both={"واجهة المنيو السريعة · Quick Homepage Toggles"} /></h2>
              <ActionForm action={saveStorefrontAction.bind(null, business.id)} submitLabel="Save homepage settings" keepValues>
                <label className="admin__field"><AdminLabel value={"القالب · Menu template"} /><select name="preset" className="admin__select" defaultValue={storefrontConfig.preset}>
                    {STOREFRONT_PRESETS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label className="admin__field">
                  <span><input type="checkbox" name="usePresetLayout" defaultChecked={storefrontConfig.usePresetLayout} /><AdminLabel value={" استخدام تخطيط القالب · Use template recommended photo layout"} /></span>
                </label>
                <p className="admin__hint"><AdminLabel value={"Templates preserve your logo, colours, fonts, dishes and permanent QR. Uncheck the layout option to use your custom photo layout below."} /></p>
                {STOREFRONT_CONTROLS.map(({ key, label }) => (
                  <label className="admin__field" key={key}>
                    <span><input type="checkbox" name={key} defaultChecked={storefrontConfig[key]} /> {label}</span>
                  </label>
                ))}
              </ActionForm>
            </section>
          ) : null}

          <section className="admin__panel">
            <h2 className="admin__panel-title">1 · الشعار · Logo</h2>
            <div className="design__logo">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <AdminAttributes><img
                  src={logo.url}
                  alt="Current logo"
                  className="design__logo-image"
                  style={{
                    inlineSize: 'auto',
                    blockSize: '6rem',
                    maxInlineSize: '16rem',
                  }}
                /></AdminAttributes>
              ) : (
                <span className="design__logo-empty"><AdminLabel value={"No logo yet"} /></span>
              )}
              <div>
                <p className="admin__hint"><AdminLabel value={"Uploading a logo measures its colours and picks matching fonts. You can fine-tune them below afterwards."} /></p>
                <Link href={`/admin/build/${business.id}/brand`} className="admin__button">
                  {logo ? <AdminLabel value={"Change logo"} /> : <AdminLabel value={"Upload logo"} />}
                </Link>
              </div>
            </div>
          </section>

          <section className="admin__panel">
            <h2 className="admin__panel-title"><AdminText ar={"صورة الترحيب"} en={"Welcome figure"} both={"صورة الترحيب · Welcome figure"} /></h2>
            <div className="design__logo">
              {welcome ? (
                // eslint-disable-next-line @next/next/no-img-element
                <AdminAttributes><img
                  src={welcome.url}
                  alt="Current welcome figure"
                  className="design__logo-image"
                  style={{
                    inlineSize: 'auto',
                    blockSize: '6rem',
                    maxInlineSize: '12rem',
                  }}
                /></AdminAttributes>
              ) : (
                <span className="design__logo-empty"><AdminLabel value={"No figure yet"} /></span>
              )}
              <div>
                <p className="admin__hint"><AdminLabel value={"The figure appears in the welcome message when the menu opens. It is shown as uploaded."} /></p>
                <WelcomeForm businessId={business.id} hasFigure={Boolean(welcome)} />
              </div>
            </div>
          </section>

          <section className="admin__panel">
            <h2 className="admin__panel-title">2 · الألوان والخطوط · Colours &amp; fonts</h2>
            <BrandForm
              brand={business.brandTheme}
              action={updateBrandAction.bind(null, business.id, business.publicId)}
            />
          </section>

          <section className="admin__panel">
            <h2 className="admin__panel-title">3 · شكل عرض الصور · Photo layout</h2>
            <PhotoLayoutPicker
              businessId={business.id}
              layouts={definition.variants}
              current={variant.key}
              action={updateTemplateAction.bind(null, business.id, business.publicId)}
            />
          </section>
        </div>

        <StorefrontPreview businessId={business.id} initialPreset={storefrontConfig.preset} initialRecommended={storefrontConfig.usePresetLayout} />
      </div>
      </details>
    </>
  );
}
