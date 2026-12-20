import { Badge } from '@/components/ui/badge';
import { useMe } from '@/lib/me';
import { statusLabels, type OrderStatus } from '@/lib/order';

const colors: Record<OrderStatus, string> = {
  requested: 'bg-requested-tint text-requested',
  accepted: 'bg-accepted-tint text-accepted',
  in_progress: 'bg-in-progress-tint text-in-progress',
  ready: 'bg-ready-tint text-ready',
  completed: 'bg-completed-tint text-completed',
  rejected: 'bg-stopped-tint text-stopped',
  cancelled: 'bg-stopped-tint text-stopped',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { me } = useMe();
  const isNewForShop = me.role === 'shop_owner' && status === 'requested';
  return <Badge className={colors[status]}>{isNewForShop ? 'New request' : statusLabels[status]}</Badge>;
}
