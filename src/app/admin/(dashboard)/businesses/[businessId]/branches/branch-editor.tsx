'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { ActionButton, ActionForm, SelectField, TextField } from '../../../components';
import type { ActionState } from '@/server/admin/actions';

interface BranchRow {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string | null;
  phone: string | null;
  isActive: boolean;
  independentMenuId: string | null;
  addressAr: string | null;
  addressEn: string | null;
  whatsapp: string | null;
  googleMapsUrl: string | null;
  sortOrder: number;
  dishes: { value: string; label: string }[];
  saveOverride: (state: ActionState, data: FormData) => Promise<ActionState>;
  save: (state: ActionState, data: FormData) => Promise<ActionState>;
}

export function BranchEditor({
  businessId,
  publicId,
  branches,
  menus,
  createBranch,
  deleteBranch,
}: {
  businessId: string;
  publicId: string;
  branches: BranchRow[];
  menus: { value: string; label: string }[];
  createBranch: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  deleteBranch: (
    businessId: string,
    branchId: string,
    publicId: string,
  ) => Promise<ActionState>;
}) {
  return (
    <>
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"Existing branches"} /></h2>
        {branches.length === 0 ? (
          <p className="admin__empty"><AdminLabel value={"No branches yet."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th scope="col"><AdminLabel value={"Key"} /></th>
                  <th scope="col"><AdminLabel value={"Name"} /></th>
                  <th scope="col"><AdminLabel value={"Phone"} /></th>
                  <th scope="col"><AdminLabel value={"Public URL"} /></th>
                  <th scope="col"><AdminLabel value={"Actions"} /></th>
                </tr>
              </thead>
              <tbody>
                {branches.map((branch) => (
                  <tr key={branch.id} data-branch-admin={branch.key} data-rank={branch.sortOrder}>
                    <td>
                      <code>{branch.key}</code>
                    </td>
                    <td>{branch.nameEn ?? branch.nameAr} · {branch.independentMenuId ? <AdminLabel value={"Independent menu"} /> : <AdminLabel value={"Shared menu"} />} · {branch.isActive ? <AdminLabel value={"Active"} /> : <AdminLabel value={"Draft"} />}</td>
                    <td>{branch.phone ?? '—'}</td>
                    <td>
                      <a href={`/m/${publicId}/b/${branch.key}`} target="_blank" rel="noreferrer">
                        /m/{publicId}/b/{branch.key}
                      </a>
                    </td>
                    <td>
                      <details>
                        <summary><AdminText ar={"تعديل الفرع"} en={"Edit branch"} both={"تعديل الفرع · Edit branch"} /></summary>
                        <ActionForm action={branch.save} submitLabel="حفظ الفرع · Save branch">
                          <input type="hidden" name="key" value={branch.key} />
                          <TextField name="nameAr" label="Name (Arabic)" required defaultValue={branch.nameAr} />
                          <TextField name="nameEn" label="Name (English)" defaultValue={branch.nameEn} />
                          <TextField name="phone" label="Phone" defaultValue={branch.phone} />
                          <TextField name="whatsapp" label="WhatsApp" defaultValue={branch.whatsapp} />
                          <TextField name="addressAr" label="Address (Arabic)" defaultValue={branch.addressAr} />
                          <TextField name="addressEn" label="Address (English)" defaultValue={branch.addressEn} />
                          <TextField name="googleMapsUrl" label="Google Maps URL" defaultValue={branch.googleMapsUrl} />
                          <TextField name="sortOrder" label="Sort order" defaultValue={String(branch.sortOrder)} />
                          <SelectField name="isActive" label="النشر · Publication" defaultValue={String(branch.isActive)} options={[
                            { value: 'false', label: 'مسودة · Draft' }, { value: 'true', label: 'منشور · Published' },
                          ]} />
                        </ActionForm>
                      </details>
                      {branch.dishes.length > 0 && <details>
                        <summary><AdminText ar={"سعر وتوفر هذا الفرع"} en={"Branch price and availability"} both={"سعر وتوفر هذا الفرع · Branch price and availability"} /></summary>
                        <ActionForm action={branch.saveOverride} submitLabel="حفظ لهذا الفرع · Save for this branch">
                          <SelectField name="itemId" label="الصنف · Dish" options={branch.dishes} />
                          <TextField name="price" label="سعر الفرع · Branch price" hint="Leave empty to inherit the menu price." />
                          <SelectField name="availability" label="التوفر · Availability" options={[
                            { value: '', label: 'من المنيو · Inherit' }, { value: 'AVAILABLE', label: 'متاح · Available' },
                            { value: 'UNAVAILABLE', label: 'غير متاح · Unavailable' }, { value: 'HIDDEN', label: 'مخفي · Hidden' },
                          ]} />
                        </ActionForm>
                      </details>}
                      <a href={`/admin/locations/${businessId}/${branch.id}`}><AdminText ar={"مساحة الفرع"} en={"Branch workspace"} both={"مساحة الفرع · Branch workspace"} /></a>
                      <a href={`/admin/businesses/${businessId}/qr/download?format=png&branch=${encodeURIComponent(branch.key)}`}>QR</a>
                      <ActionButton
                        action={deleteBranch.bind(null, businessId, branch.id, publicId)}
                        label="حذف الفرع · Delete branch"
                        variant="danger"
                        confirm={`حذف ${branch.nameAr}؟ سيُغلق رابط الفرع وتبقى الطلبات السابقة محفوظة. · Delete ${branch.nameEn ?? branch.nameAr}? The public link will close and order history will be retained.`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"Add a branch"} /></h2>
        <ActionForm action={createBranch} submitLabel="Add branch">
          <div className="admin__grid">
            <TextField name="key" label="Key" hint="Lowercase, e.g. olaya" required />
            <TextField name="nameAr" label="Name (Arabic)" dir="rtl" required />
            <TextField name="nameEn" label="Name (English)" />
            <TextField name="phone" label="Phone" />
            <TextField name="whatsapp" label="WhatsApp" />
            <TextField name="googleMapsUrl" label="Google Maps URL" />
            <TextField name="addressAr" label="Address (Arabic)" dir="rtl" />
            <TextField name="addressEn" label="Address (English)" />
            <SelectField name="sourceMenuId" label="المنيو · Menu" options={[
              { value: '', label: 'منيو موحّد · Shared master menu' },
              ...menus.map((menu) => ({ ...menu, label: `نسخ مستقل · Independent copy: ${menu.label}` })),
            ]} />
            <fieldset>
              <legend><AdminText ar={"بيانات النسخة المستقلة"} en={"Independent copy contents"} both={"بيانات النسخة المستقلة · Independent copy contents"} /></legend>
              <input type="hidden" name="copyPreferences" value="1" />
              <label><input type="checkbox" name="copyImages" defaultChecked /><AdminLabel value={" الصور · Images"} /></label>
              <label><input type="checkbox" name="copyModifiers" defaultChecked /><AdminLabel value={" الإضافات · Modifiers"} /></label>
              <label><input type="checkbox" name="copyChannels" defaultChecked /><AdminLabel value={" أسعار القنوات · Channel prices"} /></label>
              <label><input type="checkbox" name="copyDiscounts" defaultChecked /><AdminLabel value={" خصومات الأصناف · Dish discounts"} /></label>
            </fieldset>
            <TextField name="sortOrder" label="Sort order" defaultValue="0" />
          </div>
        </ActionForm>
      </section>
    </>
  );
}
