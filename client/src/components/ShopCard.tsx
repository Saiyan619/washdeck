import { Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDistance, type NearbyShop } from '@/lib/shop';
import { ShopRating } from './Rating';

export function ShopCard({ shop }: { shop: NearbyShop }) {
  return (
    <Link to={`/customer/shops/${shop.id}`} className="block rounded-xl focus-visible:ring-3 focus-visible:ring-ring">
      <Card className="transition-colors hover:bg-accent">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <CardTitle className="min-w-0">{shop.name}</CardTitle>
            {shop.distanceKm !== null && <Badge variant="secondary">{formatDistance(shop.distanceKm)}</Badge>}
          </div>
        </CardHeader>
        <CardContent className="space-y-1 text-muted-foreground">
          <ShopRating average={shop.averageRating} count={shop.reviewCount} />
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
          {!shop.isOpen && <Badge variant="destructive">Not taking orders</Badge>}
        </CardContent>
      </Card>
    </Link>
  );
}
