import { RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorAlert } from '@/components/ErrorAlert';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, errorMessage } from '@/lib/api';
import { formatKobo } from '@/lib/money';
import { formatDateTime, handoffLabels, orderNumber, type OrderSummary } from '@/lib/order';
import { useOrderData } from '@/lib/useOrderData';

type Props = {
  title: string;
  // The API route to load, and the page each order links to.
  source: string;
  linkBase: string;
  emptyText: string;
};

function OrderList({ title, source, linkBase, emptyText }: Props) {
  const { data, error, reload } = useOrderData<OrderSummary[]>(source);
  // An owner without a shop has no orders yet.
  const hasNoShop = error instanceof ApiError && error.status === 404;
  const orders = hasNoShop ? [] : data;
  const problem = error && !hasNoShop ? errorMessage(error) : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Button variant="outline" onClick={reload}>
          <RefreshCw />
          Refresh
        </Button>
      </div>
      <ErrorAlert message={problem} />
      {!orders && !problem && (
        <div className="space-y-4" role="status" aria-label="Loading orders">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {orders?.length === 0 && <p className="py-8 text-center text-muted-foreground">{emptyText}</p>}
      <ul className="space-y-4">
        {orders?.map((order) => (
          <li key={order.id}>
            <Link to={`${linkBase}/${order.id}`} className="block rounded-xl focus-visible:ring-3 focus-visible:ring-ring">
              <Card className="transition-colors hover:bg-accent">
                <CardContent className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium">{order.shopName ?? order.customerName ?? 'Customer'}</p>
                    <p className="text-muted-foreground">
                      {orderNumber(order.id)}, {formatDateTime(order.createdAt)}, {handoffLabels[order.handoffType].toLowerCase()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-medium">{formatKobo(order.total)}</span>
                    <StatusBadge status={order.status} />
                  </div>
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export const CustomerOrders = () => (
  <OrderList
    title="My orders"
    source="/my-orders"
    linkBase="/customer/orders"
    emptyText="You haven't sent any orders yet. Find a shop to get started."
  />
);

export const ShopOrders = () => (
  <OrderList
    title="Orders"
    source="/my-shop/orders"
    linkBase="/shop/orders"
    emptyText="No orders yet. New requests from customers will appear here."
  />
);
