import { Clock, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatDistance, type NearbyShop } from '@/lib/shop';
import { ShopRating } from './Rating';
import { ShopFrontImage } from './ShopFrontImage';
import { RowLink } from './RowList';

export function ShopRow({ shop }: { shop: NearbyShop }) {
  return (
    <RowLink to={`/customer/shops/${shop.id}`}>
      <div className="flex gap-4">
        <ShopFrontImage shop={shop} width={96} height={96} className="size-20 shrink-0 rounded-lg sm:size-24" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="min-w-0 font-heading text-lg font-semibold">{shop.name}</h2>
            {shop.distanceKm !== null && (
              <span className="shrink-0 text-sm font-medium">{formatDistance(shop.distanceKm)}</span>
            )}
          </div>
          <div className="mt-1 space-y-1 text-sm text-muted-foreground">
            <p>
              <ShopRating average={shop.averageRating} count={shop.reviewCount} />
            </p>
            <p className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              {shop.address}
            </p>
            {shop.openingHours && (
              <p className="flex gap-2">
                <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
                {shop.openingHours}
              </p>
            )}
            {!shop.isOpen && <Badge variant="secondary">Not taking orders</Badge>}
          </div>
        </div>
      </div>
    </RowLink>
  );
}
