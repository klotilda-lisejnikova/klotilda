import { AWAITING_TRANSFER } from '@klotilda/domain';
import type { OrderStatus, PaymentKind, PaymentStatus } from '@klotilda/domain';

/** The tabs of the orders list: where in its life an order is, as status filters. */
export interface OrderStage {
  value: string;
  label: string;
  filter: {
    paymentStatus?: PaymentStatus[];
    orderStatus?: OrderStatus[];
    paymentKind?: PaymentKind[];
  };
  /** The tab shows how many orders wait in it. */
  counted?: boolean;
}

const { paymentStatus: UNPAID, orderStatus: OPEN } = AWAITING_TRANSFER;

export const ORDER_STAGES: OrderStage[] = [
  {
    value: 'awaiting-payment',
    label: 'Čeká na platbu',
    filter: AWAITING_TRANSFER,
    counted: true,
  },
  {
    value: 'to-prepare',
    label: 'K odeslání',
    filter: { paymentStatus: ['paid'], orderStatus: OPEN },
    counted: true,
  },
  {
    value: 'cash-to-prepare',
    label: 'K přípravě, hotově',
    filter: { paymentStatus: UNPAID, orderStatus: OPEN, paymentKind: ['cash'] },
    counted: true,
  },
  { value: 'handed-over', label: 'Odesláno', filter: { orderStatus: ['shipped', 'ready'] } },
  { value: 'done', label: 'Hotové', filter: { orderStatus: ['delivered'] } },
  { value: 'cancelled', label: 'Zrušené', filter: { orderStatus: ['cancelled'] } },
  { value: 'all', label: 'Všechny', filter: {} },
];

const DAY_MS = 86_400_000;

export function daysSince(value: string | Date): number {
  return Math.floor((Date.now() - new Date(value).getTime()) / DAY_MS);
}
