
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { upgradeLegacyBranchAction } from '@/server/admin/duplicate-restaurant-action';
import { copyBranchAction } from '@/server/admin/branch-lifecycle-actions';
import { saveBranchDeliveryHours, saveDirectOrderPolicy } from '@/server/admin/direct-orders';
import { readDirectOrderPolicy } from '@/lib/direct-order';
import { getBranchDashboard } from '@/server/admin/branch-dashboard';
import { formatLocalDateTime } from '@/server/offers/datetime';
import { readBranchDiscount } from '@/server/profile/branch-discount';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { formatMinorAsDecimal } from '@/lib/money';
import { parseWorkingHours, TIMEZONE_OPTIONS } from '@/server/business/hours';
import { resolveTenantContext, requireBranchContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { updateWorkingHoursAction, updateBranchAction, publishMenuAction, deleteBranchAction } from '@/server/admin/actions';
import { saveBranchDishOverrideAction, saveBranchDiscountAction } from '@/server/admin/branch-menu-actions';
import { saveBranchChannelAction } from '@/server/admin/branch-channels';
import { getDeliverySettings } from '@/server/delivery/service';
import { inheritDeliveryAction } from '@/server/admin/delivery-actions';
import { SALES_CHANNELS, estimateChannelPricing } from '@/lib/channel-pricing';
import { ActionButton, ActionForm, SelectField, TextField } from '../../../components';
import { HoursForm } from '../../../businesses/[businessId]/hours/hours-form';
import { DeliveryForm } from '../../../businesses/[businessId]/delivery/delivery-form';

export default async function BranchWorkspace({ params, searchParams }: {
  params: Promise<{ businessId: string; branchId: string }>;
  searchParams: Promise<{ item?: string; channel?: string }>;
}) {
  const [{ businessId, branchId }, query, user] = await Promise.all([params, searchParams, requireUser()]);
  const access = await requireBranchContext(user, businessId, branchId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const [branch, delivery, tenant] = await Promise.all([
    prisma.branch.findFirstOrThrow({
      where: { id: access.branchId, businessId: access.businessId },
      include: { business: { select: { publicId: true, nameAr: true, nameEn: true, currency: true, workingHours: true } },
        workspaceBusiness: { select: { id: true, status: true } },
        independentMenu: { select: { id: true, titleAr: true, status: true } },
      },
    }),
    getDeliverySettings(user, businessId, branchId),
    resolveTenantContext(user, businessId),
  ]);
  if (branch.workspaceBusiness && !branch.deletedAt) {
    const workspaceAccess = await resolveTenantContext(user, branch.workspaceBusiness.id);
    return <>
      <header className="admin__header">
        <h1>{branch.nameAr}{branch.nameEn ? ` · ${branch.nameEn}` : ''}</h1>
        <p>مساحة مستقلة · Independent workspace · {branch.workspaceBusiness.status}</p>
      </header>
      <div className="admin__actions">
        {workspaceAccess && <Link href={`/admin/businesses/${branch.workspaceBusiness.id}`}><AdminText ar={"فتح إدارة الفرع"} en={"Open branch administration"} both={"فتح إدارة الفرع · Open branch administration"} /></Link>}
        <Link href={`/admin/locations/${businessId}/${branchId}/orders`}><AdminText ar={"الطلبات السابقة"} en={"Previous branch orders"} both={"الطلبات السابقة · Previous branch orders"} /></Link>
        {workspaceAccess && <Link href={`/admin/preview/${branch.workspaceBusiness.id}`}><AdminText ar={"معاينة"} en={"Preview"} both={"معاينة · Preview"} /></Link>}
        <a href={`/admin/businesses/${businessId}/qr/download?format=png&branch=${encodeURIComponent(branch.key)}`}><AdminText ar={"تنزيل QR"} en={"Download QR"} both={"تنزيل QR · Download QR"} /></a>
      </div>
      {tenant && roleAtLeast(tenant.role, 'MANAGER') && <section className="admin__panel">
        <ActionForm action={updateBranchAction.bind(null, businessId, branchId, branch.business.publicId)} submitLabel="حفظ حالة الرابط · Save link status">
          <input type="hidden" name="key" value={branch.key} />
          <input type="hidden" name="nameAr" value={branch.nameAr} />
          <input type="hidden" name="nameEn" value={branch.nameEn ?? ''} />
          <input type="hidden" name="sortOrder" value={branch.sortOrder} />
          <SelectField name="isActive" label="رابط الفرع · Branch link" defaultValue={String(branch.isActive)} options={[
            { value: 'true', label: 'ظاهر · Active' }, { value: 'false', label: 'مغلق · Closed' },
          ]} />
        </ActionForm>
        <ActionButton action={deleteBranchAction.bind(null, businessId, branchId, branch.business.publicId)}
          label="حذف الفرع · Delete branch" confirm={`حذف ${branch.nameAr} وإغلاق الرابط مع حفظ الطلبات؟ · Close this branch and keep its order history?`} />
      </section>}
    </>;
  }

  const menus = await prisma.menu.findMany({
    where: {
      businessId: access.businessId,
      ...(branch.independentMenuId ? { id: branch.independentMenuId } : { independentBranch: null, status: 'ACTIVE', currentVersionId: { not: null } }),
    },
    select: {
      id: true, titleAr: true, status: true, categories: {
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true, nameAr: true, items: { select: { id: true, nameAr: true, priceMinor: true, costMinor: true, currency: true } } },
      },
    },
  });
  const { visits, orderTotals } = await getBranchDashboard(access.businessId, branch.key);
  const items = menus.flatMap((menu) => menu.categories.flatMap((category) => category.items));
  const selected = items.find(({ id }) => id === query.item) ?? items[0];
  const channel = SALES_CHANNELS.find((value) => value === query.channel) ?? SALES_CHANNELS[0];
  const [override, channelOverride, inheritedChannel] = selected ? await Promise.all([
    prisma.branchItemOverride.findUnique({ where: { branchId_itemId: { branchId, itemId: selected.id } } }),
    prisma.branchChannelListing.findUnique({ where: { branchId_itemId_channel: { branchId, itemId: selected.id, channel } } }),
    prisma.channelListing.findUnique({ where: { itemId_channel: { itemId: selected.id, channel } } }),
  ]) : [null, null, null];
  const branchDiscount = readBranchDiscount(override?.discountOverride);
  const zone = parseWorkingHours(branch.workingHours ?? branch.business.workingHours)?.timezone ?? 'Asia/Riyadh';
  const listing = channelOverride ?? inheritedChannel;
  const profit = listing && selected ? estimateChannelPricing({
    ...listing, costMinor: selected.costMinor ?? 0,
    commissionRate: listing.commissionBps / 100, paymentRate: listing.paymentBps / 100, taxOnFeesRate: listing.feeTaxBps / 100,
  }) : null;
  const publicHref = `/m/${branch.business.publicId}/b/${encodeURIComponent(branch.key)}`;
  const shownPrice = override?.priceMinor ?? selected?.priceMinor;
  const editor = roleAtLeast(access.role, 'EDITOR');
  const manager = roleAtLeast(access.role, 'MANAGER');
  const direct = readDirectOrderPolicy(branch.directOrderPolicy);

  return <>
    <header className="admin__header">
      <div><h1>{branch.nameAr}{branch.nameEn ? ` · ${branch.nameEn}` : ''}</h1>
      {branch.deletedAt && <p><AdminText ar={"فرع محذوف"} en={"Deleted branch"} both={"فرع محذوف · Deleted branch"} /></p>}
      <p>{branch.business.nameEn ?? branch.business.nameAr} · {branch.independentMenuId ? <AdminLabel value={"منيو مستقل · Independent menu"} /> : <AdminLabel value={"منيو مشترك · Shared menu"} />}</p></div>
      <div className="admin__actions">
        <Link href={`/admin/locations/${businessId}/${branchId}/preview`}><AdminText ar={"معاينة الفرع"} en={"Branch preview"} both={"معاينة الفرع · Branch preview"} /></Link>
        {branch.isActive && <Link href={publicHref}><AdminText ar={"المنيو المنشور"} en={"Live menu"} both={"المنيو المنشور · Live menu"} /></Link>}
        <a href={`/admin/businesses/${businessId}/qr/download?format=png&branch=${encodeURIComponent(branch.key)}`}>QR</a>
        {tenant && <Link href={`/admin/businesses/${businessId}/branches`}><AdminText ar={"إدارة الفروع"} en={"Manage branches"} both={"إدارة الفروع · Manage branches"} /></Link>}
      </div>
    </header>
    {!branch.deletedAt && tenant && roleAtLeast(tenant.role, 'MANAGER') && <section className="admin__panel">
      <h2><AdminText ar={"إدارة الفرع"} en={"Branch management"} both={"إدارة الفرع · Branch management"} /></h2>
      <details><summary><AdminText ar={"نسخ الفرع بالكامل"} en={"Duplicate branch"} both={"نسخ الفرع بالكامل · Duplicate branch"} /></summary>
        <ActionForm action={copyBranchAction.bind(null, businessId, branchId, false)} submitLabel="إنشاء نسخة مستقلة · Create independent copy">
          <TextField name="nameAr" label="اسم الفرع بالعربية · Arabic branch name" defaultValue={branch.nameAr} required />
          <TextField name="nameEn" label="اسم الفرع بالإنجليزية · English branch name" defaultValue={branch.nameEn} />
          <TextField name="key" label="مفتاح الرابط الجديد · New public URL key" required />
        </ActionForm>
      </details>
      {user.role === 'SUPER_ADMIN' && <ActionButton action={upgradeLegacyBranchAction.bind(null, businessId, branchId)}
        label="تحويل الفرع إلى مساحة مستقلة · Convert to an independent workspace"
        confirm="إنشاء مساحة مستقلة مع إبقاء المنيو الحالي متاحًا حتى نشر النسخة؟ · Keep the existing menu live until the independent workspace is published?" />}
      {<ActionButton action={deleteBranchAction.bind(null, businessId, branchId, branch.business.publicId)}
        label="حذف الفرع من المنيو · Remove branch from menu"
        confirm={`إغلاق رابط ${branch.nameAr} وإيقاف الطلبات الجديدة مع حفظ الطلبات السابقة؟ · Close this branch link and preserve its orders?`} />}
    </section>}
    <section className="admin__panel">
      <h2><AdminText ar={"آخر 30 يومًا"} en={"Last 30 days"} both={"آخر 30 يومًا · Last 30 days"} /></h2>
      <dl className="admin__grid">
        <div><dt><AdminLabel value={"زيارات الفرع · Branch visits"} /></dt><dd>{visits}</dd></div>
        <div><dt><AdminLabel value={"طلبات الفرع المسجلة · Recorded branch orders"} /></dt><dd>{orderTotals._count}</dd></div>
        {manager && <div><dt><AdminLabel value={"قيمة الطلبات المسجلة · Recorded order value"} /></dt>
          <dd>{formatMinorAsDecimal(Number(orderTotals._sum.totalMinor ?? 0), branch.business.currency)} {branch.business.currency}</dd></div>}
      </dl>
    </section>
    <AdminAttributes><nav className="admin__actions" aria-label="Branch tools">
      <Link href={`/admin/locations/${businessId}/${branchId}/orders`}><AdminText ar={"الطلبات"} en={"Orders"} both={"الطلبات · Orders"} /></Link>
      <a href="#branch-menu"><AdminText ar={"المنيو"} en={"Menu"} both={"المنيو · Menu"} /></a><a href="#branch-delivery"><AdminText ar={"التوصيل"} en={"Delivery"} both={"التوصيل · Delivery"} /></a><a href="#branch-hours"><AdminText ar={"أوقات العمل"} en={"Hours"} both={"أوقات العمل · Hours"} /></a>
    </nav></AdminAttributes>
    {manager && !branch.deletedAt && <section className="admin__panel">
      <h2><AdminText ar={"بيانات الفرع والنشر"} en={"Branch contact and publication"} both={"بيانات الفرع والنشر · Branch contact and publication"} /></h2>
      <ActionForm action={updateBranchAction.bind(null, businessId, branchId, branch.business.publicId)} submitLabel="حفظ الفرع · Save branch">
        <input type="hidden" name="key" value={branch.key} />
        <input type="hidden" name="sortOrder" value={branch.sortOrder} />
        <div className="admin__grid">
          <TextField name="nameAr" label="Arabic name" defaultValue={branch.nameAr} required />
          <TextField name="nameEn" label="English name" defaultValue={branch.nameEn} />
          <TextField name="phone" label="Phone" defaultValue={branch.phone} />
          <TextField name="whatsapp" label="WhatsApp" defaultValue={branch.whatsapp} />
          <TextField name="addressAr" label="Arabic address" defaultValue={branch.addressAr} />
          <TextField name="addressEn" label="English address" defaultValue={branch.addressEn} />
          <TextField name="googleMapsUrl" label="Maps URL" defaultValue={branch.googleMapsUrl} />
          <SelectField name="isActive" label="الظهور · Publication" defaultValue={String(branch.isActive)} options={[
            { value: 'true', label: 'ظاهر · Active' }, { value: 'false', label: 'مسودة · Draft' },
          ]} />
        </div>
      </ActionForm>
    </section>}
    <section className="admin__panel" id="branch-menu">
      <h2><AdminText ar={"أقسام وأصناف الفرع"} en={"Branch categories and dishes"} both={"أقسام وأصناف الفرع · Branch categories and dishes"} /></h2>
      {branch.independentMenuId && editor && <div className="admin__actions">
        {tenant && roleAtLeast(tenant.role, 'EDITOR') && <Link href={`/admin/businesses/${businessId}/manage?menu=${branch.independentMenuId}`}><AdminText ar={"تحرير المنيو المستقل"} en={"Edit independent menu"} both={"تحرير المنيو المستقل · Edit independent menu"} /></Link>}
        <ActionButton action={publishMenuAction.bind(null, businessId, branch.independentMenuId, branch.business.publicId, branchId)} label="نشر المنيو المستقل · Publish independent menu" />
      </div>}
      {menus.map((menu) => <details key={menu.id}><summary>{menu.titleAr} · {menu.status}</summary>
        <ul>{menu.categories.map((category) => <li key={category.id}>{category.nameAr} · {category.items.length}</li>)}</ul>
      </details>)}
      {selected && <>
        <AdminAttributes><form className="admin__actions" aria-label="Branch dish and channel">
          <SelectField name="item" label="الصنف · Dish" defaultValue={selected.id} options={items.map(({ id, nameAr }) => ({ value: id, label: nameAr }))} />
          <SelectField name="channel" label="القناة · Channel" defaultValue={channel} options={SALES_CHANNELS.map((value) => ({ value, label: value }))} />
          <button type="submit" className="admin__button"><AdminText ar={"عرض"} en={"Show"} both={"عرض · Show"} /></button>
        </form></AdminAttributes>
        <p>{selected.nameAr} · {shownPrice == null ? <AdminLabel value={"السعر غير محدد · No price set"} /> : `${formatMinorAsDecimal(shownPrice, selected.currency)} ${selected.currency}`}</p>
        {editor && <ActionForm key={selected.id} action={saveBranchDishOverrideAction.bind(null, businessId, branchId)} submitLabel="حفظ السعر والتوفر · Save branch price and availability">
          <input type="hidden" name="itemId" value={selected.id} />
          <TextField name="price" label="سعر الفرع · Branch price" defaultValue={override?.priceMinor == null ? '' : formatMinorAsDecimal(override.priceMinor, selected.currency)} hint="Leave empty to inherit." />
          <SelectField name="availability" label="التوفر · Availability" defaultValue={override?.availability ?? ''} options={[
            { value: '', label: 'من المنيو · Inherit' }, ...['AVAILABLE', 'UNAVAILABLE', 'SEASONAL', 'HIDDEN'].map((value) => ({ value, label: value })),
          ]} />
        </ActionForm>}
        <h2><AdminText ar={"خصم الصنف لهذا الفرع"} en={"Branch dish discount"} both={"خصم الصنف لهذا الفرع · Branch dish discount"} /></h2>
        <p>{branchDiscount === null ? <AdminLabel value={"إعدادات المطعم · Restaurant default"} /> : branchDiscount.enabled ? <AdminLabel value={"خصم مستقل · Branch discount"} /> : <AdminLabel value={"معطّل لهذا الفرع · Disabled at this branch"} />}</p>
        {manager && <ActionForm key={selected.id}
          action={saveBranchDiscountAction.bind(null, businessId, branchId)} submitLabel="حفظ خصم الفرع · Save branch discount">
          <input type="hidden" name="itemId" value={selected.id} />
          <input type="hidden" name="version" value={override?.updatedAt.toISOString() ?? ''} />
          <div className="admin__grid">
            <SelectField name="source" label="مصدر الخصم · Discount source"
              defaultValue={branchDiscount === null ? 'inherit' : branchDiscount.enabled ? 'branch' : 'disabled'} options={[
                { value: 'inherit', label: 'تسعير المطعم · Restaurant default' },
                { value: 'branch', label: 'خصم مستقل · Branch discount' },
                { value: 'disabled', label: 'تعطيل لهذا الفرع · Disable at this branch' },
              ]} />
            <SelectField name="mode" label="نوع الخصم · Discount type" defaultValue={branchDiscount?.mode ?? 'PERCENT'} options={[
              { value: 'PERCENT', label: 'نسبة · Percentage' }, { value: 'AMOUNT', label: 'مبلغ · Amount' }, { value: 'PRICE', label: 'سعر نهائي · Final price' },
            ]} />
            <TextField name="value" label="قيمة الخصم · Discount value" defaultValue={branchDiscount?.value == null ? '' :
              branchDiscount.mode === 'PERCENT' ? String(branchDiscount.value) : formatMinorAsDecimal(branchDiscount.value, selected.currency)} />
            <label className="admin__field"><AdminLabel value={"من · Starts ("} />{zone})<input className="admin__input" name="startsAt" type="datetime-local" defaultValue={formatLocalDateTime(branchDiscount?.startsAt ?? null, zone)} /></label>
            <label className="admin__field"><AdminLabel value={"إلى · Ends ("} />{zone})<input className="admin__input" name="endsAt" type="datetime-local" defaultValue={formatLocalDateTime(branchDiscount?.endsAt ?? null, zone)} /></label>
          </div>
        </ActionForm>}
        <h2><AdminText ar={"تسعير قناة الفرع"} en={"Branch channel pricing"} both={"تسعير قناة الفرع · Branch channel pricing"} /></h2>
        <p>{channel} · {channelOverride ? <AdminLabel value={"تسعير مستقل · Branch override"} /> : <AdminLabel value={"تسعير المطعم · Restaurant default"} />}</p>
        {profit && <p><AdminLabel value={"صافي الإيراد · Net revenue: "} />{formatMinorAsDecimal(profit.settlementMinor, selected.currency)} {selected.currency}</p>}
        {manager && <ActionForm key={`${selected.id}:${channel}`}
          action={saveBranchChannelAction.bind(null, businessId, branchId)} submitLabel="حفظ سعر القناة · Save channel price">
          <input type="hidden" name="itemId" value={selected.id} /><input type="hidden" name="channel" value={channel} />
          <input type="hidden" name="version" value={channelOverride?.updatedAt.toISOString() ?? ''} />
          <SelectField name="mode" label="مصدر السعر · Pricing source" defaultValue="override" options={[
            { value: 'override', label: 'تخصيص الفرع · Branch override' }, { value: 'inherit', label: 'تسعير المطعم · Inherit restaurant pricing' },
          ]} />
          <div className="admin__grid">
            {([
              ['price', 'السعر · Price', listing?.priceMinor, selected.currency],
              ['discount', 'الخصم · Discount', listing?.discountMinor, selected.currency],
              ['delivery', 'التوصيل · Delivery fee', listing?.deliveryMinor, selected.currency],
              ['fixedPayment', 'رسم الدفع · Fixed payment fee', listing?.fixedPaymentMinor, selected.currency],
              ['commission', 'العمولة % · Commission %', listing?.commissionBps, 'SAR'],
              ['payment', 'نسبة الدفع % · Payment %', listing?.paymentBps, 'SAR'],
              ['feeTax', 'ضريبة الرسوم % · Fee tax %', listing?.feeTaxBps, 'SAR'],
            ] as const).map(([name, label, amount, currency]) => (
              <TextField key={name} name={name} label={label} defaultValue={formatMinorAsDecimal(amount ?? 0, currency)} />
            ))}
          </div>
          <label><input type="checkbox" name="available" defaultChecked={listing?.available ?? true} /><AdminLabel value={" متاح · Available"} /></label>
        </ActionForm>}
      </>}
    </section>
    <section className="admin__panel" id="branch-delivery">
      <h2><AdminText ar={"الطلبات المباشرة"} en={"Direct ordering"} both={"الطلبات المباشرة · Direct ordering"} /></h2>
      {manager && <ActionForm action={saveDirectOrderPolicy.bind(null, businessId, branchId)} submitLabel="حفظ الطلبات المباشرة · Save direct ordering">
        <label><input type="checkbox" name="directEnabled" defaultChecked={direct?.enabled ?? false} /><AdminLabel value={" تفعيل الطلب من المنيو · Accept orders through the menu"} /></label>
        <label><input type="checkbox" name="deliveryEnabled" defaultChecked={direct?.deliveryEnabled ?? false} /><AdminLabel value={" تفعيل التوصيل المباشر · Enable direct delivery"} /></label>
        <div className="admin__grid">
          <TextField name="minimum" label="الحد الأدنى للتوصيل · Delivery minimum"
            defaultValue={formatMinorAsDecimal(direct?.minimumMinor ?? 0, delivery.currency)} />
          <TextField name="freeFrom" label="توصيل مجاني من · Free delivery from"
            defaultValue={direct?.freeFromMinor == null ? '' : formatMinorAsDecimal(direct.freeFromMinor, delivery.currency)} />
          <TextField name="eta" label="وقت الوصول بالدقائق · ETA (minutes)" defaultValue={direct?.etaMinutes?.toString()} />
          <TextField name="tax" label="الضريبة المشمولة % · Included tax %"
            defaultValue={formatMinorAsDecimal(direct?.includedTaxBps ?? 0, 'SAR')} />
        </div>
        <label><input type="checkbox" name="payment" value="CASH" defaultChecked={direct?.paymentMethods.includes('CASH') ?? true} /><AdminLabel value={" نقدًا عند الاستلام · Cash on receipt"} /></label>
        <label><input type="checkbox" name="payment" value="CARD_ON_RECEIPT" defaultChecked={direct?.paymentMethods.includes('CARD_ON_RECEIPT') ?? false} /><AdminLabel value={" بطاقة عند الاستلام · Card on receipt"} /></label>
      </ActionForm>}
      {manager && <details><summary><AdminText ar={"أوقات التوصيل"} en={"Delivery hours"} both={"أوقات التوصيل · Delivery hours"} /></summary>
        <HoursForm action={saveBranchDeliveryHours.bind(null, businessId, branchId)} hours={parseWorkingHours(branch.deliveryHours)} timezones={TIMEZONE_OPTIONS} />
      </details>}
      <h2><AdminText ar={"توصيل الفرع"} en={"Branch delivery"} both={"توصيل الفرع · Branch delivery"} /></h2>
      <p>{branch.deliveryOverride ? <AdminLabel value={"إعدادات مستقلة · Branch override"} /> : <AdminLabel value={"إعدادات المطعم · Inherited from restaurant"} />}</p>
      {delivery.canEdit && branch.deliveryOverride !== null && <ActionButton
        action={inheritDeliveryAction.bind(null, businessId, branchId)} label="استرجاع إعدادات المطعم · Inherit restaurant delivery" />}
      <DeliveryForm key={JSON.stringify([delivery.origin, delivery.zones])} businessId={businessId} branchId={branchId}
        canEdit={delivery.canEdit} currency={delivery.currency} origin={delivery.origin} zones={delivery.zones.map((zone) => ({
          maxKm: String(zone.maxKm), fee: formatMinorAsDecimal(zone.feeMinor, delivery.currency), nameAr: zone.nameAr ?? undefined, nameEn: zone.nameEn ?? undefined,
        }))} />
    </section>
    <section className="admin__panel" id="branch-hours">
      <h2><AdminText ar={"أوقات عمل الفرع"} en={"Branch working hours"} both={"أوقات عمل الفرع · Branch working hours"} /></h2>
      {manager ? <HoursForm action={updateWorkingHoursAction.bind(null, businessId, { kind: 'branch', branchId })}
        hours={parseWorkingHours(branch.workingHours)} timezones={TIMEZONE_OPTIONS} /> : <Link href="/admin/locations"><AdminText ar={"أوقات العمل"} en={"Branch hours"} both={"أوقات العمل · Branch hours"} /></Link>}
    </section>
  </>;
}
