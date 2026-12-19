
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { prisma } from '@/server/db/client';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { listMedia } from '@/server/media/service';
import { requireTenantContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import {
  assignMediaAction,
  backfillDerivativesAction,
  deleteMediaAction,
  linkMediaAction,
  setAltTextAction,
  setFocalPointAction,
  uploadMediaAction,
} from '@/server/admin/media-actions';
import { MediaLibrary } from './library';
import { LinkImageForm } from './link-form';
import { ActionForm } from '../../../components';

export const dynamic = 'force-dynamic';

export default async function MediaPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const [media, context] = await Promise.all([
    listMedia(user, businessId),
    requireTenantContext(user, businessId),
  ]);
  const gallery = await prisma.menuItemImage.findMany({
    where: { media: { businessId }, item: { businessId } },
    select: { mediaId: true, item: { select: { nameAr: true, itemCode: true, category: { select: { nameAr: true } } } } },
  });
  const missingImages = business.menus.flatMap(({ categories }) =>
    categories.flatMap(({ items }) => items.filter((item) => item.imageMediaId === null && item.availability !== 'HIDDEN')),
  );

  const itemCodes = business.menus.flatMap((menu) =>
    menu.categories.flatMap((category) => category.items.map((item) => item.itemCode)),
  );
  const categoryKeys = business.menus.flatMap((menu) =>
    menu.categories.map((category) => category.key),
  );

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"مكتبة الصور"} en={"Media Library"} both={"مكتبة الصور · Media Library"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Upload once, assign anywhere. Alt text is authored per language and never generated from a filename."} /></p>
        </div>
      </header>

      <LinkImageForm action={linkMediaAction.bind(null, business.id, business.publicId)} />

      {missingImages.length > 0 ? (
        <section className="admin__panel" aria-labelledby="items-without-cover">
          <h2 id="items-without-cover"><AdminLabel value={"أصناف بلا صورة رئيسية · Items without a cover image ("} />{missingImages.length})</h2>
          {roleAtLeast(context.role, 'EDITOR') && media.length > 0 ? (
            <ActionForm action={assignMediaAction.bind(null, business.id, business.publicId)} submitLabel="Assign cover image">
              <input type="hidden" name="targetType" value="item" />
              <label className="admin__field"><AdminLabel value={"الصنف · Item without cover image"} /><select className="admin__select" name="targetKey" required defaultValue="">
                  <option value="" disabled><AdminLabel value={"Choose an item"} /></option>
                  {missingImages.map((item) => <option key={item.id} value={item.itemCode}>{item.nameAr} · {item.itemCode}</option>)}
                </select>
              </label>
              <label className="admin__field"><AdminLabel value={"الصورة · Library image"} /><select className="admin__select" name="mediaId" required defaultValue="">
                  <option value="" disabled><AdminLabel value={"Choose an image"} /></option>
                  {media.map((entry) => <option key={entry.id} value={entry.id}>{entry.altAr || entry.altEn || entry.originalName || entry.sourceUrl || entry.id}</option>)}
                </select>
              </label>
            </ActionForm>
          ) : (
            <ul>{missingImages.map((item) => <li key={item.id}>{item.nameAr} · {item.itemCode}</li>)}</ul>
          )}
        </section>
      ) : null}

      <MediaLibrary
        businessId={business.id}
        publicId={business.publicId}
        media={media.map((entry) => ({
          id: entry.id,
          kind: entry.kind,
          url: entry.url,
          sourceUrl: entry.sourceUrl,
          altAr: entry.altAr,
          altEn: entry.altEn,
          originalName: entry.originalName,
          sizeKb: Math.ceil(entry.sizeBytes / 1024),
          width: entry.width,
          height: entry.height,
          focalX: entry.focalX,
          focalY: entry.focalY,
          derivativeWidths: entry.derivativeWidths,
          quality: entry.quality,
          categories: [...new Set([
            ...business.menus.flatMap((menu) => menu.categories.filter((category) =>
              category.imageMediaId === entry.id || category.items.some((item) => item.imageMediaId === entry.id),
            ).map((category) => category.nameAr)),
            ...gallery.filter((link) => link.mediaId === entry.id).map(({ item }) => item.category.nameAr),
          ])],
          items: [...new Set([
            ...business.menus.flatMap((menu) => menu.categories.flatMap((category) =>
              category.items.filter((item) => item.imageMediaId === entry.id).map((item) => `${item.nameAr} · ${item.itemCode}`),
            )),
            ...gallery.filter((link) => link.mediaId === entry.id).map(({ item }) => `${item.nameAr} · ${item.itemCode}`),
          ])],
        }))}
        itemCodes={itemCodes}
        categoryKeys={categoryKeys}
        uploadMedia={uploadMediaAction.bind(null, business.id, business.publicId)}
        assignMedia={assignMediaAction.bind(null, business.id, business.publicId)}
        setFocalPoint={setFocalPointAction}
        setAltText={setAltTextAction}
        optimiseAll={backfillDerivativesAction}
        deleteMedia={deleteMediaAction}
      />
    </>
  );
}
