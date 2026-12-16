import { NextResponse } from 'next/server';
import { parsePublicId } from '@/lib/public-id';
import { resolveAndTrackPublicChannelClick } from '@/server/channels/platforms';
import { RULES, clientIdentity, consume } from '@/server/security/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Public outbound delivery-platform & sales-channel click tracker + redirector.
 *
 * URL format: `/go/{publicId}/{channelSlug}?branch={branchKey}&utm_source=...&utm_medium=...&utm_campaign=...`
 *
 * Records clicks strictly in `channel_click_events` (completely separate from
 * confirmed `customer_orders` and actual revenue) and redirects safely.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicId: string; channel: string }> },
) {
  const { publicId: rawPublicId, channel } = await params;
  const publicId = parsePublicId(rawPublicId);
  if (!publicId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (consume(RULES.events, `go:${clientIdentity(request)}:${publicId}`).limited) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const url = new URL(request.url);
  const resolved = await resolveAndTrackPublicChannelClick({
    publicId,
    channelParam: channel,
    branchKey: url.searchParams.get('branch'),
    utmSource: url.searchParams.get('utm_source'),
    utmMedium: url.searchParams.get('utm_medium'),
    utmCampaign: url.searchParams.get('utm_campaign'),
    utmContent: url.searchParams.get('utm_content'),
    headers: request.headers,
  });

  if (!resolved) {
    return NextResponse.json({ error: 'Channel link not available' }, { status: 404 });
  }

  return NextResponse.redirect(resolved.destinationUrl, {
    status: 302,
    headers: { 'Cache-Control': 'no-store' },
  });
}
