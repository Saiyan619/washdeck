import { useCallback, useEffect, useState } from 'react';
import { ErrorAlert } from '@/components/ErrorAlert';
import { Message } from '@/components/Message';
import { ServiceList } from '@/components/ServiceList';
import { ShopPhotos } from '@/components/ShopPhotos';
import { ShopForm } from '@/components/ShopForm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ApiError, errorMessage, useApi } from '@/lib/api';
import type { MyShop as MyShopData } from '@/lib/shop';

export function MyShop() {
  const api = useApi();
  // undefined while loading, null when the owner has no shop yet.
  const [shop, setShop] = useState<MyShopData | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setShop(await api<MyShopData>('/my-shop'));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setShop(null);
      else setLoadError(errorMessage(err));
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleOpen(isOpen: boolean) {
    setActionError(null);
    try {
      await api('/my-shop', { method: 'PATCH', body: { isOpen } });
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (loadError) {
    return (
      <Message text={loadError}>
        <Button variant="outline" onClick={load}>
          Try again
        </Button>
      </Message>
    );
  }
  if (shop === undefined) return <Message text="Loading…" />;

  if (shop === null || editing) {
    return (
      <main className="mx-auto max-w-2xl space-y-6 p-4 py-8">
        <h1 className="font-heading text-3xl font-semibold">{shop ? 'Edit shop' : 'Set up your shop'}</h1>
        <ShopForm
          shop={shop ?? undefined}
          onSaved={(saved) => {
            setShop({ ...saved, services: shop?.services ?? [], photos: shop?.photos ?? [] });
            setEditing(false);
          }}
          onCancel={shop ? () => setEditing(false) : undefined}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-4 py-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 font-heading text-3xl font-semibold">{shop.name}</h1>
          <Button variant="outline" onClick={() => setEditing(true)}>
            Edit shop
          </Button>
        </div>
        <div className="text-muted-foreground">
          <p>{shop.address}</p>
          <p>{shop.phone}</p>
          {shop.openingHours && <p>{shop.openingHours}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={shop.isOpen ? 'default' : 'secondary'}>
            {shop.isOpen ? 'Open for new orders' : 'New orders paused'}
          </Badge>
          <Button variant="outline" onClick={() => toggleOpen(!shop.isOpen)}>
            {shop.isOpen ? 'Pause orders' : 'Resume orders'}
          </Button>
        </div>
        <ErrorAlert message={actionError} />
      </section>
      <ShopPhotos photos={shop.photos} onChange={load} />
      <ServiceList services={shop.services} onChange={load} />
    </main>
  );
}
