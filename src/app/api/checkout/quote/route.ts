import { checkoutQuoteSchema, quoteCheckout } from '@/server/checkout/quote';
import { clientIdentity, consume, RULES } from '@/server/security/rate-limit';

export async function POST(request: Request) {
  if (consume(RULES.menuOrders, `quote:${clientIdentity(request)}`).limited) {
    return Response.json({ code: 'RATE_LIMITED' }, { status: 429 });
  }
  const parsed = checkoutQuoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ code: 'INVALID_QUOTE' }, { status: 400 });

  const quote = await quoteCheckout(parsed.data);
  return Response.json(quote, { status: quote.ok ? 200 : 422, headers: { 'Cache-Control': 'no-store' } });
}
