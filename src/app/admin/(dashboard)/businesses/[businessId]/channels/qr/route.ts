import QRCode from 'qrcode';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { CHANNEL_METADATA } from '@/lib/channel-pricing';
import { isSalesChannel } from '@/server/admin/channel-listings';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/**
 * Generates a high-contrast downloadable SVG QR code pointing at the tracked
 * channel ordering link `/go/{publicId}/{channelSlug}[?branch={branchKey}&utm_campaign=...]`.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { businessId } = await params;
  let context;
  try {
    context = await requireTenantContext(user, businessId, 'VIEWER');
  } catch (error) {
    if (error instanceof TenantAccessError) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    throw error;
  }

  const url = new URL(request.url);
  const channel = url.searchParams.get('channel') ?? '';
  if (!isSalesChannel(channel)) {
    return NextResponse.json({ error: 'Invalid channel' }, { status: 400 });
  }

  const branchId = url.searchParams.get('branchId') || null;
  const utmCampaign = url.searchParams.get('utm_campaign')?.trim() || null;

  const [business, branch] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: context.businessId }, select: { publicId: true, slug: true } }),
    branchId
      ? prisma.branch.findFirst({ where: { id: branchId, businessId: context.businessId }, select: { key: true } })
      : Promise.resolve(null),
  ]);

  const meta = CHANNEL_METADATA[channel];
  const publicBase = getEnv().PUBLIC_URL.replace(/\/$/, '');
  const target = new URL(`${publicBase}/go/${business.publicId}/${meta.slug}`);
  if (branch) target.searchParams.set('branch', branch.key);
  target.searchParams.set('utm_medium', 'qr');
  if (utmCampaign) target.searchParams.set('utm_campaign', utmCampaign);

  const svg = await QRCode.toString(target.toString(), {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 512,
    color: { dark: '#0B203D', light: '#FFFFFF' },
  });

  const fileName = `${business.slug}-${meta.slug}${branch ? `-${branch.key}` : ''}-qr.svg`;
  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
