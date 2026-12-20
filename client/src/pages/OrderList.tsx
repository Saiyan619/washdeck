import { RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/EmptyState';
import { ErrorAlert } from '@/components/ErrorAlert';
import { RowLink, RowList } from '@/components/RowList';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, errorMessage } from '@/lib/api';
import { formatKobo } from '@/lib/money';
import { formatDateTime, handoffLabels, orderNumber, type OrderSummary } from '@/lib/order';
import { useOrderData } from '@/lib/useOrderData';

type Empty = { title: string; text: string; link?: { to: string; label: string } };

const noShop: Empty = {
  title: 'Your shop comes first',
  text: 'Customers can send you orders once your shop is set up.',
  link: { to: '/shop', label: 'Set up your shop' },
};

type Props = {
  title: string;
  // The API route to load, and the page each order links to.
  source: string;
  linkBase: string;
  // Shown when there are no orders. An owner without a shop is sent to set one up instead.
  empty: Empty;
};

function OrderList({ title, source, linkBase, empty }: Props) {
  const { data, error, reload } = useOrderData<OrderSummary[]>(source);
  // An owner without a shop has no orders yet.
  const hasNoShop = error instanceof ApiError && error.status === 404;
  const orders = hasNoShop ? [] : data;
  const { link, ...emptyMessage } = hasNoShop ? noShop : empty;
  const problem = error && !hasNoShop ? errorMessage(error) : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-semibold">{title}</h1>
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
      {orders?.length === 0 && (
        <EmptyState {...emptyMessage}>
          {link && (
            <Button asChild>
              <Link to={link.to}>{link.label}</Link>
            </Button>
          )}
        </EmptyState>
      )}
      {orders && orders.length > 0 && (
        <RowList>
          {orders.map((order) => (
            <RowLink key={order.id} to={`${linkBase}/${order.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold">{order.shopName ?? order.customerName ?? 'Customer'}</p>
                  <p className="text-sm text-muted-foreground">
                    {orderNumber(order.id)}, {formatDateTime(order.createdAt)}, {handoffLabels[order.handoffType].toLowerCase()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="font-medium tabular-nums">{formatKobo(order.total)}</span>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            </RowLink>
          ))}
        </RowList>
      )}
    </main>
  );
}

export const CustomerOrders = () => (
  <OrderList
    title="My orders"
    source="/my-orders"
    linkBase="/customer/orders"
    empty={{
      title: 'No orders yet',
      text: 'Choose a shop and send your first order. You can follow it here.',
      link: { to: '/customer', label: 'Find a shop' },
    }}
  />
);

export const ShopOrders = () => (
  <OrderList
    title="Orders"
    source="/my-shop/orders"
    linkBase="/shop/orders"
    empty={{ title: 'No orders yet', text: 'New requests from customers will appear here, with a sound.' }}
  />
);
