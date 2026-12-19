
import { AdminText } from '@/app/admin/locale';
import { archiveRestaurantAction } from '@/server/admin/actions';
import { deleteRestaurantAction, publishRestaurantAction, unpublishRestaurantAction } from '@/server/admin/restaurant-lifecycle-actions';
import { ActionButton, ActionForm, TextField } from '../components';

export function RestaurantLifecycle({ business }: { business: { id: string; nameAr: string; status: string } }) {
  return <details>
    <summary><AdminText ar={"إدارة النشر والحذف"} en={"Publication and deletion"} both={"إدارة النشر والحذف · Publication and deletion"} /></summary>
    {business.status === 'DRAFT' && <ActionButton action={publishRestaurantAction.bind(null, business.id)} label="نشر · Publish" />}
    {business.status === 'ACTIVE' && <ActionButton action={unpublishRestaurantAction.bind(null, business.id)}
      label="إلغاء النشر · Unpublish" confirm="إخفاء المنيو العام؟ · Hide the public menu?" />}
    <ActionButton action={archiveRestaurantAction.bind(null, business.id, business.status !== 'INACTIVE')}
      label={business.status === 'INACTIVE' ? 'استعادة كمسودة · Restore as draft' : 'أرشفة · Archive'}
      confirm={business.status === 'INACTIVE' ? undefined : 'أرشفة المطعم وإيقاف المنيو العام؟ · Archive and hide the public menu?'} />
    {business.status === 'INACTIVE' && <ActionForm action={deleteRestaurantAction.bind(null, business.id)}
      submitLabel="حذف المطعم نهائيًا · Permanently delete restaurant">
      <p><AdminText ar={"يتحقق النظام من الفروع والطلبات والسجلات قبل الحذف"} en={"Branches, orders and records are checked before deletion."} both={"يتحقق النظام من الفروع والطلبات والسجلات قبل الحذف · Branches, orders and records are checked before deletion."} /></p>
      <TextField name="confirmation" label={`اكتب الاسم للتأكيد · Type the name to confirm: ${business.nameAr}`} required />
    </ActionForm>}
  </details>;
}
