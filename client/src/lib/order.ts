import type { Shop } from './shop';

export type OrderStatus =
  | 'requested'
  | 'accepted'
  | 'rejected'
  | 'in_progress'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type HandoffType = 'drop_off' | 'shop_collects';

export type OrderSummary = {
  id: string;
  status: OrderStatus;
  handoffType: HandoffType;
  total: number;
  createdAt: string;
  // Each side's list names the other one.
  shopName?: string;
  customerName?: string | null;
};

export type OrderDetails = Omit<OrderSummary, 'shopName' | 'customerName'> & {
  note: string | null;
  items: { id: string; name: string; unitPrice: number; quantity: number }[];
  // Phone numbers are null until the shop accepts.
  shop: Pick<Shop, 'id' | 'name' | 'address' | 'lat' | 'lng'> & { phone: string | null };
  customer: { name: string | null; phone: string | null };
  review: { rating: number; comment: string | null; createdAt: string } | null;
};

export const statusLabels: Record<OrderStatus, string> = {
  requested: 'Waiting for the shop',
  accepted: 'Accepted',
  rejected: 'Declined',
  in_progress: 'In progress',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const handoffLabels: Record<HandoffType, string> = {
  drop_off: 'Customer drops off',
  shop_collects: 'Shop collects',
};

// A short reference both sides can read out over the phone.
export const orderNumber = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;

const dateTime = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
