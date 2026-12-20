import { Organizer, type Group } from './organizer';
import { categoryKey } from '@/templates/street-food/sabah/section-plan';
import { Award, BadgePercent, Sparkles, Tags } from 'lucide-react';
import { AdminLabel, AdminText } from '@/app/admin/locale';
import { saveCollectionsAction } from '@/server/admin/section-presentation-actions';
import { COLLECTIONS } from '@/templates/street-food/sabah/collections';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { SECTION_STYLES, type SectionStyle } from '@/templates/street-food/sabah/section-layout';
import { ActionForm } from '../../../components';
import { PhotoShapes } from './photo-shapes';
import styles from './collection-panel.module.css';

const icons = { savings: Tags, chef: Award, deals: BadgePercent, recent: Sparkles };
const layouts: Record<SectionStyle, string> = {
  auto: 'تلقائي · Auto',
  grid: 'بطاقات · Cards',
  list: 'قائمة · List',
  large: 'صور كبيرة · Large photos',
  carousel: 'سلايدر · Carousel',
  featured: 'طبق مميز أولاً · Featured first',
};

export function CollectionPanel({
  businessId,
  menus,
  publicId,
  settings,
  canManage,
}: {
  businessId: string;
  menus: {
    key: string;
    titleAr: string;
    categories: {
      key: string;
      isActive: boolean;
      nameAr: string;
      nameEn: string | null;
      items: (Group['items'][number] & { availability: string })[];
    }[];
  }[];
  publicId: string;
  settings: unknown;
  canManage: boolean;
}) {
  const config = readStorefrontConfig(settings);
  const shelves = config.themePreset !== 'classic' || !!config.collectionLayouts;
  const cards = (
    <div className={styles.grid}>
      {COLLECTIONS.map(({ id, flag, ar, en, rule }) => {
        const Icon = icons[id];
        const view = config.collectionLayouts?.[id];
        const enabled =
          config[flag] && (shelves || id === 'deals' || (id === 'recent' && publicId === ASAD_MENU_ID));
        return (
          <fieldset key={id} className={styles.card} disabled={!canManage} data-collection={id}>
            <legend className={styles.legend}>
              <AdminText ar={ar} en={en} />
            </legend>
            <div className={styles.top}>
              <Icon aria-hidden size={20} />
              <strong>
                <AdminText ar={ar} en={en} />
              </strong>
              <label className={styles.switch}>
                <input type="checkbox" name={id + ':visible'} defaultChecked={enabled} />
                <AdminText ar="إظهار" en="Show" />
              </label>
            </div>
            <p>
              <AdminLabel value={rule} />
            </p>
            <label className={styles.layout}>
              <AdminText ar="عرض الأطباق" en="Dish layout" />
              <select name={id + ':layout'} className="admin__select" defaultValue={view?.layout ?? 'auto'}>
                {SECTION_STYLES.map((style) => (
                  <option key={style} value={style}>
                    <AdminLabel value={layouts[style]} />
                  </option>
                ))}
              </select>
            </label>
            <PhotoShapes name={id + ':shape'} selected={view?.shape} />
          </fieldset>
        );
      })}
    </div>
  );
  return (
    <section id="automatic-sections" className={'admin__panel ' + styles.panel}>
      <h2 className="admin__panel-title">
        <AdminText ar="الأقسام التلقائية" en="Automatic sections" />
      </h2>
      <p className="admin__hint">
        <AdminText
          ar="تسري على قوائم المطعم كلها. تظهر الأطباق هنا وفي أقسامها الأصلية، ويختفي القسم الفارغ تلقائيًا."
          en="Applies to all menus at this restaurant. Dishes stay in their original sections. Empty sections are hidden."
        />
      </p>
      {canManage ? (
        <ActionForm
          action={saveCollectionsAction.bind(null, businessId)}
          submitLabel="حفظ ونشر ترتيب الأقسام والأطباق · Apply sections and dishes to live menus"
          keepValues
        >
          <input type="hidden" name="collectionSettings" value="1" />
          {cards}
          <Organizer
            initial={config.sectionPlan}
            groups={menus.flatMap((menu) =>
              menu.categories
                .filter((c) => c.isActive)
                .map((c) => ({
                  id: categoryKey(menu.key, c.key),
                  menu: menu.key,
                  title: menu.titleAr,
                  nameAr: c.nameAr,
                  nameEn: c.nameEn,
                  items: c.items
                    .filter((item) => item.availability !== 'HIDDEN')
                    .map(({ itemCode, nameAr, nameEn }) => ({ itemCode, nameAr, nameEn })),
                })),
            )}
          />
        </ActionForm>
      ) : (
        cards
      )}
    </section>
  );
}
