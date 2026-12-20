import { ArrowLeft, Clock, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Marker } from 'react-leaflet';
import { useNavigate, useParams } from 'react-router';
import { ErrorAlert } from '@/components/ErrorAlert';
import { BaseMap, pinIcon } from '@/components/map';
import { OrderForm } from '@/components/OrderForm';
import { ShopRating } from '@/components/Rating';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, errorMessage, useApi } from '@/lib/api';
import { formatKobo } from '@/lib/money';
import type { ShopDetails } from '@/lib/shop';

export function ShopDetail() {
  const { id } = useParams();
  const api = useApi();
  const navigate = useNavigate();
  const [shop, setShop] = useState<ShopDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setShop(null);
    setError(null);
    api<ShopDetails>(`/shops/${id}`)
      .then((found) => current && setShop(found))
      .catch((err) => {
        if (!current) return;
        // A 400 means the id in the link isn't valid.
        const notFound = err instanceof ApiError && (err.status === 404 || err.status === 400);
        setError(notFound ? "We couldn't find this shop." : errorMessage(err));
      });
    return () => {
      current = false;
    };
  }, [api, id, attempt]);

  // Goes back to the same search, or to the start if this page was opened directly.
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/customer'));

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4 py-8">
      <Button variant="ghost" onClick={goBack} className="-ml-3 px-3 text-muted-foreground">
        <ArrowLeft />
        Back to shops
      </Button>
      <ErrorAlert message={error} />
      {error && (
        <Button variant="outline" onClick={() => setAttempt(attempt + 1)}>
          Try again
        </Button>
      )}
      {!shop && !error && (
        <div className="space-y-4" role="status" aria-label="Loading shop">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-48" />
        </div>
      )}
      {shop && (
        <>
          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-semibold">{shop.name}</h1>
            <ShopRating average={shop.averageRating} count={shop.reviewCount} />
            {!shop.isOpen && <Badge variant="secondary">Not taking orders right now</Badge>}
            <p className="flex gap-2 text-muted-foreground">
              <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
              {shop.address}
            </p>
            <p className="flex gap-2 text-muted-foreground">
              <Clock className="mt-1 size-4 shrink-0" aria-hidden />
              {shop.openingHours ?? 'Opening hours not given'}
            </p>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            {shop.isOpen && shop.services.length > 0 ? (
              <OrderForm shop={shop} />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Services and prices</CardTitle>
                </CardHeader>
                <CardContent>
                  {shop.services.length === 0 && (
                    <p className="text-muted-foreground">This shop hasn't listed any services yet.</p>
                  )}
                  <ul className="divide-y">
                    {shop.services.map((service) => (
                      <li key={service.id} className="flex justify-between gap-4 py-3">
                        <span className="min-w-0">{service.name}</span>
                        <span className="shrink-0 font-medium">{formatKobo(service.price)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
            <BaseMap center={shop} zoom={15} className="h-56 lg:h-80">
              <Marker position={shop} icon={pinIcon} alt={shop.name} />
            </BaseMap>
          </div>
        </>
      )}
    </main>
  );
}
