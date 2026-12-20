import { ArrowLeft, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Marker } from 'react-leaflet';
import { Link, useParams } from 'react-router';
import { ErrorAlert } from '@/components/ErrorAlert';
import { BaseMap, pinIcon } from '@/components/map';
import { ReviewCard } from '@/components/ReviewCard';
import { StatusBadge } from '@/components/StatusBadge';
import { WashingLine } from '@/components/WashingLine';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, errorMessage, useApi } from '@/lib/api';
import { useMe } from '@/lib/me';
import { formatKobo } from '@/lib/money';
import { formatDateTime, handoffLabels, orderNumber, type OrderDetails, type OrderStatus } from '@/lib/order';
import { useOrderData } from '@/lib/useOrderData';

// What the shop can do next. The server enforces the same rules.
const shopActions: Partial<Record<OrderStatus, { to: OrderStatus; label: string }[]>> = {
  requested: [
    { to: 'accepted', label: 'Accept order' },
    { to: 'rejected', label: 'Decline' },
  ],
  accepted: [{ to: 'in_progress', label: 'Start work' }],
  in_progress: [{ to: 'ready', label: 'Mark as ready' }],
  ready: [{ to: 'completed', label: 'Mark as completed' }],
};

function PhoneLink({ phone }: { phone: string }) {
  return (
    <p className="flex gap-2">
      <Phone className="mt-0.5 size-4 shrink-0" aria-hidden />
      <a className="font-medium text-primary underline underline-offset-4" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
        {phone}
      </a>
    </p>
  );
}

// Used by both the customer and the shop. The server decides who may open which order.
export function OrderDetail() {
  const { id } = useParams();
  const { me } = useMe();
  const api = useApi();
  const { data: order, error: loadError, reload } = useOrderData<OrderDetails>(`/orders/${id}`);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isShop = me.role === 'shop_owner';

  // A 400 means the id in the link isn't valid.
  const notFound = loadError instanceof ApiError && (loadError.status === 404 || loadError.status === 400);
  const loadProblem = notFound ? "We couldn't find this order." : loadError ? errorMessage(loadError) : null;

  async function save(request: () => Promise<unknown>) {
    setSaving(true);
    setSaveError(null);
    try {
      await request();
    } catch (err) {
      setSaveError(errorMessage(err));
    }
    // Also after a failure, in case the other side just changed the order.
    await reload();
    setSaving(false);
  }

  const moveTo = (status: OrderStatus) =>
    save(() => api(`/orders/${id}/status`, { method: 'PATCH', body: { status } }));
  const cancel = () => save(() => api(`/orders/${id}/cancel`, { method: 'POST' }));

  const actions = (isShop && order && shopActions[order.status]) || [];
  const canCancel = !isShop && (order?.status === 'requested' || order?.status === 'accepted');

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 py-8">
      <Button asChild variant="ghost" className="-ml-3 px-3 text-muted-foreground">
        <Link to={isShop ? '/shop/orders' : '/customer/orders'}>
          <ArrowLeft />
          All orders
        </Link>
      </Button>
      <ErrorAlert message={loadProblem} />
      <ErrorAlert message={saveError} />
      {!order && !loadError && (
        <div className="space-y-4" role="status" aria-label="Loading order">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48" />
        </div>
      )}
      {order && (
        <>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-3xl font-semibold">Order {orderNumber(order.id)}</h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-muted-foreground">
              {isShop ? (order.customer.name ?? 'Customer') : order.shop.name},{' '}
              {formatDateTime(order.createdAt)}
            </p>
          </div>

          <WashingLine status={order.status} />

          {actions.length > 0 && (
            <div className="flex gap-3">
              {actions.map(({ to, label }) => (
                <Button
                  key={to}
                  variant={to === 'rejected' ? 'outline' : 'default'}
                  onClick={() => moveTo(to)}
                  disabled={saving}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}

          {canCancel && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={saving}>
                  Cancel order
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You can't undo this. To order again, you'd send a new request.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep order</AlertDialogCancel>
                  <AlertDialogAction onClick={cancel}>Yes, cancel it</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          {order.status === 'completed' && <ReviewCard order={order} isShop={isShop} onReviewed={reload} />}

          <Card>
            <CardHeader>
              <CardTitle>Order details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="divide-y">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-4 py-3 first:pt-0">
                    <span className="min-w-0">
                      {item.quantity} × {item.name}
                      <span className="block text-sm text-muted-foreground">{formatKobo(item.unitPrice)} each</span>
                    </span>
                    <span className="shrink-0 font-medium">{formatKobo(item.unitPrice * item.quantity)}</span>
                  </li>
                ))}
                <li className="flex items-baseline justify-between gap-4 pt-4 font-heading text-xl font-semibold">
                  <span>Estimated total</span>
                  <span className="shrink-0">{formatKobo(order.total)}</span>
                </li>
              </ul>
              <p>{handoffLabels[order.handoffType]}</p>
              {order.note && (
                <div>
                  <p className="font-medium">Note</p>
                  <p className="whitespace-pre-wrap text-muted-foreground">{order.note}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {isShop && order.customer.phone && (
            <Card>
              <CardHeader>
                <CardTitle>Contact {order.customer.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <PhoneLink phone={order.customer.phone} />
              </CardContent>
            </Card>
          )}

          {!isShop && order.shop.phone && (
            <Card>
              <CardHeader>
                <CardTitle>Contact {order.shop.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <PhoneLink phone={order.shop.phone} />
                <p className="flex gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {order.shop.address}
                </p>
                <BaseMap center={order.shop} zoom={15} className="h-56">
                  <Marker position={order.shop} icon={pinIcon} alt={order.shop.name} />
                </BaseMap>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </main>
  );
}
