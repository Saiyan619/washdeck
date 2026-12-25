import { MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { ShopFrontImage } from '@/components/ShopFrontImage';
import { ShopRating } from '@/components/Rating';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { Area } from '@/lib/geocode';
import { formatDistance, type NearbyShop } from '@/lib/shop';

export const SEARCH_RADIUS_KM = 25;
const MAX_SHOWN = 5;
// The last tile fills whatever is left of its row.
const lastTileSpan = ['sm:col-span-2 lg:col-span-3', 'lg:col-span-2', 'sm:col-span-2 lg:col-span-1'];

type Props = {
  area: Area | null;
  shops: NearbyShop[] | null;
  failed: boolean;
  onRetry: () => void;
  onClear: () => void;
};

// Opening a shop needs an account. Clerk sends people to redirect_url after they sign in.
const shopLink = (id: string) => `/sign-in?${new URLSearchParams({ redirect_url: `/customer/shops/${id}` })}`;

// The real shops, straight from the API.
export function ShopResults({ area, shops, failed, onRetry, onClear }: Props) {
  const count = shops?.length ?? 0;

  function summary() {
    if (failed) return "We couldn't load the shops.";
    if (!shops) return 'Loading shops…';
    if (area && count === 0) return 'No shops here yet. Try a bigger area nearby.';
    if (count === 0) return 'The first shops are joining now.';
    if (area) return `${count === 1 ? '1 shop' : `${count} shops`} within ${SEARCH_RADIUS_KM} km, nearest first.`;
    return 'Search your area to see the nearest first.';
  }

  return (
    <section id="shops" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:py-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-heading text-4xl font-bold text-balance">
            {area ? `Shops near ${area.label.split(',')[0]}` : 'Shops on Washdeck'}
          </h2>
          <p className="mt-2 text-lg text-muted-foreground" role="status">
            {summary()}
          </p>
        </div>
        {failed && (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
        {area && !failed && (
          <Button variant="outline" onClick={onClear}>
            Show all shops
          </Button>
        )}
      </div>

      <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {!shops && !failed && [1, 2, 3].map((n) => <Skeleton key={n} className="h-72 rounded-2xl" />)}
        {shops?.slice(0, MAX_SHOWN).map((shop) => (
          <li key={shop.id}>
            <Link to={shopLink(shop.id)} className="group block rounded-2xl">
              <ShopFrontImage shop={shop} width={400} height={192} className="h-48 w-full rounded-2xl" />
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h3 className="min-w-0 font-heading text-xl font-semibold group-hover:text-primary">{shop.name}</h3>
                {shop.distanceKm !== null && (
                  <span className="shrink-0 text-sm font-medium">{formatDistance(shop.distanceKm)}</span>
                )}
              </div>
              <p className="mt-1">
                <ShopRating average={shop.averageRating} count={shop.reviewCount} />
              </p>
              <p className="mt-1 flex gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                {shop.address}
              </p>
              {!shop.isOpen && (
                <Badge variant="secondary" className="mt-2">
                  Not taking orders
                </Badge>
              )}
            </Link>
          </li>
        ))}
        {shops && (
          <li
            className={`flex min-h-48 flex-col items-start justify-center gap-4 rounded-2xl bg-accent p-6 sm:p-8 ${lastTileSpan[Math.min(count, MAX_SHOWN) % 3]}`}
          >
            <div>
              <h3 className="font-heading text-2xl font-semibold text-balance">Do you run a laundry shop?</h3>
              <p className="mt-1">Customers nearby could find you here.</p>
            </div>
            <Button asChild variant="outline">
              <Link to="/sign-up">List your shop</Link>
            </Button>
          </li>
        )}
      </ul>

      {count > MAX_SHOWN && (
        <Button asChild size="lg" className="mt-10">
          <Link to="/sign-up">See all shops</Link>
        </Button>
      )}
    </section>
  );
}
