import type { CustomerOrderStatus } from '@/generated/prisma/enums';

export const ORDER_STATUS_LABELS = {
  SENT: 'مرسل · Sent',
  CONFIRMED: 'مؤكد · Confirmed',
  PREPARING: 'قيد التحضير · Preparing',
  READY: 'جاهز · Ready',
  OUT_FOR_DELIVERY: 'خرج للتوصيل · Out for delivery',
  COMPLETED: 'مكتمل · Completed',
  CANCELLED: 'ملغى · Cancelled',
} satisfies Record<CustomerOrderStatus, string>;

export const CONFIRMED_ORDER_STATUSES: CustomerOrderStatus[] = [
  'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED',
];

export function nextOrderStatuses(current: CustomerOrderStatus, orderType: string, asad: boolean): CustomerOrderStatus[] {
  if (!asad) return (['SENT', 'CONFIRMED', 'CANCELLED'] as const).filter((status) => status !== current);
  switch (current) {
    case 'SENT': return ['CONFIRMED', 'CANCELLED'];
    case 'CONFIRMED': return ['PREPARING', 'CANCELLED'];
    case 'PREPARING': return ['READY', 'CANCELLED'];
    case 'READY': return [orderType === 'delivery' ? 'OUT_FOR_DELIVERY' : 'COMPLETED', 'CANCELLED'];
    case 'OUT_FOR_DELIVERY': return ['COMPLETED', 'CANCELLED'];
    case 'COMPLETED':
    case 'CANCELLED': return [];
  }
}
