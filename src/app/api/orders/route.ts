import { z } from 'zod';
import { prisma } from '@/server/db/client';
import { PAYMENT_METHODS } from '@/lib/direct-order';
import { isValidPhone } from '@/lib/delivery';
import { NextResponse } from 'next/server';
import { createOrderTracking } from '@/server/checkout/tracking';
import { checkoutQuoteSchema, quoteCheckout } from '@/server/checkout/quote';
import { minorUnitDigits } from '@/lib/money';
import { parsePublicId } from '@/lib/public-id';
import { recordMenuOrder, type MenuOrderInput } from '@/server/customers/record';
import { RULES, clientIdentity, consume } from '@/server/security/rate-limit';

/**
 * An order as it leaves the menu for WhatsApp, recorded for the restaurant's
 * order log and dashboard. The menu fires this after opening WhatsApp and
 * never waits on it, so a slow or failed write cannot hold up an order.
 *
 * Untrusted input: validated and bounded in recordMenuOrder. The answer is
 * the same whether or not anything was recorded, so this endpoint does not
 * reveal which restaurants or dishes exist.
 */

const directDetails = z.object({
  requestId: z.string().regex(/^[a-f0-9]{32}$/),
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(25).refine(isValidPhone),
  address: z.string().trim().max(350).optional(),
  apartment: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
  payment: z.enum(PAYMENT_METHODS),
  expectedTotalMinor: z.number().int().min(0),
  expectedTaxMinor: z.number().int().min(0),
  expectedDeliveryMinor: z.number().int().min(0),
  expectedDiscountMinor: z.number().int().min(0),
});

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null) return new NextResponse(null, { status: 400 });
    body = parsed as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const publicId = typeof body.publicId === 'string' ? parsePublicId(body.publicId) : null;
  if (!publicId) return new NextResponse(null, { status: 400 });

  if (consume(RULES.menuOrders, `${clientIdentity(request)}:${publicId}`).limited) {
    return new NextResponse(null, { status: 429 });
  }

  if ('checkout' in body) {
    const checkout = body.checkout;
    if (typeof checkout !== 'object' || checkout === null) return new NextResponse(null, { status: 400 });
    const parsed = checkoutQuoteSchema.safeParse({ ...checkout, publicId, orderType: body.orderType });
    if (!parsed.success) return new NextResponse(null, { status: 400 });
    const direct = parsed.data.direct ? directDetails.safeParse(body) : null;
    if (direct && (!direct.success || !parsed.data.branchKey ||
      (parsed.data.orderType === 'delivery' && (!direct.data.address || !parsed.data.location)))) {
      return NextResponse.json({ code: 'INVALID_ORDER_DETAILS' }, { status: 400 });
    }
    const tracking = createOrderTracking(direct?.success ? direct.data.requestId : undefined);
    const receipt = (orderId: string) => NextResponse.json({ orderId, trackingPath: `/m/${publicId}/track/${tracking.token}` },
      { status: 201, headers: { 'Cache-Control': 'no-store' } });
    const existing = () => prisma.customerOrder.findFirst({
      where: { trackingTokenHash: tracking.hash, branchKey: parsed.data.branchKey, business: { publicId, status: 'ACTIVE' } }, select: { id: true },
    });
    if (direct?.success) {
      const placed = await existing();
      if (placed) return receipt(placed.id);
    }
    const quote = await quoteCheckout(parsed.data);
    if (!quote.ok) return NextResponse.json({ code: quote.code }, { status: 422 });
    if (direct?.success && (!quote.paymentMethods?.includes(direct.data.payment) || direct.data.expectedTotalMinor !== quote.totalMinor ||
      direct.data.expectedTaxMinor !== quote.taxMinor || direct.data.expectedDeliveryMinor !== quote.deliveryMinor ||
      direct.data.expectedDiscountMinor !== quote.discountMinor)) {
      return NextResponse.json({ code: 'QUOTE_CHANGED' }, { status: 409 });
    }
    const divisor = 10 ** minorUnitDigits(quote.currency);
    const fulfillment = direct?.success ? {
      address: parsed.data.orderType === 'delivery' ? direct.data.address ?? null : null,
      apartment: parsed.data.orderType === 'delivery' ? direct.data.apartment ?? null : null,
      location: parsed.data.orderType === 'delivery' ? parsed.data.location ?? null : null,
      notes: direct.data.notes ?? null, payment: direct.data.payment,
      taxMinor: quote.taxMinor, discountMinor: quote.discountMinor, etaMinutes: quote.etaMinutes ?? null,
    } : undefined;
    const orderId = await recordMenuOrder(publicId, {
      ...body,
      orderType: parsed.data.orderType,
      items: quote.items.map(({ code, quantity, lineMinor }) => ({
        code, qty: quantity, total: lineMinor / divisor,
      })),
      deliveryFee: quote.deliveryMinor / divisor,
    }, { trackingTokenHash: tracking.hash, branchKey: parsed.data.branchKey, fulfillment,
      lineDetails: direct?.success ? quote.items.map(({ notes, selections }) => ({ notes: notes ?? null, selections: selections ?? [] })) : undefined,
    }).catch(async (error) => {
      if (direct?.success && (error as { code?: string })?.code === 'P2002') return (await existing())?.id ?? null;
      throw error;
    });
    if (direct?.success && orderId) return receipt(orderId);
    return orderId
      ? NextResponse.json({ orderId, quote, trackingPath: `/m/${publicId}/track/${tracking.token}` }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
      : new NextResponse(null, { status: 422 });
  }

  try {
    await recordMenuOrder(publicId, body as unknown as MenuOrderInput);
  } catch (error) {
    // The customer's order already went to WhatsApp; a failed copy is logged, never surfaced.
    console.error('menu order not recorded', error instanceof Error ? error.message : error);
  }
  return new NextResponse(null, { status: 204 });
}
