import type { ComponentProps } from 'react';
import { Badge } from '@/components/ui/badge';
import { useMe } from '@/lib/me';
import { statusLabels, type OrderStatus } from '@/lib/order';

const variants: Record<OrderStatus, ComponentProps<typeof Badge>['variant']> = {
  requested: 'outline',
  accepted: 'default',
  in_progress: 'default',
  ready: 'default',
  completed: 'secondary',
  rejected: 'destructive',
  cancelled: 'secondary',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { me } = useMe();
  const isNewForShop = me.role === 'shop_owner' && status === 'requested';
  return <Badge variant={variants[status]}>{isNewForShop ? 'New request' : statusLabels[status]}</Badge>;
}
