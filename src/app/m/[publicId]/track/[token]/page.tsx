import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ORDER_STATUS_LABELS } from '@/lib/order-status';
import { readOrderTracking } from '@/server/checkout/tracking';
import { RefreshOrderStatus } from './refresh';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'متابعة الطلب · Order tracking',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string; token: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ publicId, token }, query] = await Promise.all([params, searchParams]);
  const order = await readOrderTracking(publicId, token);
  if (!order) notFound();
  const ar = query.lang !== 'en';
  const timestamp = new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh',
  });
  const [arabicStatus, englishStatus] = ORDER_STATUS_LABELS[order.status].split(' · ');

  return (
    <main lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'} className="mx-auto max-w-lg space-y-6 p-6 sm:p-10">
      <h1 className="text-3xl font-bold">{ar ? 'متابعة الطلب' : 'Order tracking'}</h1>
      <p>{ar ? order.business.nameAr : order.business.nameEn ?? order.business.nameAr}</p>
      <p role="status" className="text-xl font-semibold">{ar ? arabicStatus : englishStatus}</p>
      <p>{ar ? 'آخر تحديث' : 'Last updated'} <time dateTime={order.updatedAt.toISOString()}>{timestamp.format(order.updatedAt)}</time></p>
      <Link className="underline" href={`/m/${encodeURIComponent(publicId)}?lang=${ar ? 'ar' : 'en'}`}>
        {ar ? 'العودة إلى المنيو' : 'Back to menu'}
      </Link>
      {order.status !== 'CANCELLED' && order.status !== 'COMPLETED' ? <RefreshOrderStatus /> : null}
    </main>
  );
}
