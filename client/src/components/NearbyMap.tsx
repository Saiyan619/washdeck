import L from 'leaflet';
import { useEffect, useState } from 'react';
import { CircleMarker, Marker, Popup } from 'react-leaflet';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { LAGOS, type Location } from '@/lib/geolocation';
import { formatDistance, type NearbyShop } from '@/lib/shop';
import { BaseMap, pinIcon, toLocation } from './map';

type Props = {
  // Null when the customer hasn't picked a location.
  center: Location | null;
  shops: NearbyShop[];
  onSearchHere: (location: Location) => void;
};

export function NearbyMap({ center, shops, onSearchHere }: Props) {
  const [map, setMap] = useState<L.Map | null>(null);
  const lat = center?.lat;
  const lng = center?.lng;

  useEffect(() => {
    if (lat !== undefined && lng !== undefined) map?.setView({ lat, lng });
  }, [map, lat, lng]);

  // Without a location, zoom to fit every shop.
  useEffect(() => {
    if (map && lat === undefined && shops.length > 0) {
      map.fitBounds(L.latLngBounds(shops), { padding: [40, 40], maxZoom: 14 });
    }
  }, [map, lat, shops]);

  return (
    <div className="space-y-3">
      <BaseMap ref={setMap} center={center ?? LAGOS} zoom={12} className="h-[60vh] min-h-80 lg:h-[70vh]">
        {center && <CircleMarker center={center} radius={8} pathOptions={{ color: '#0f1b2d', fillOpacity: 0.5 }} />}
        {shops.map((shop) => (
          <Marker key={shop.id} position={shop} icon={pinIcon} alt={shop.name}>
            <Popup>
              <strong>{shop.name}</strong>
              <br />
              {shop.distanceKm === null ? shop.address : formatDistance(shop.distanceKm)}
              <br />
              {!shop.isOpen && (
                <>
                  Not taking orders
                  <br />
                </>
              )}
              <Link to={`/customer/shops/${shop.id}`}>View shop</Link>
            </Popup>
          </Marker>
        ))}
      </BaseMap>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Move the map to another area, then search there.
          {center && ' The dark dot is where you searched.'}
        </p>
        <Button variant="outline" onClick={() => map && onSearchHere(toLocation(map.getCenter()))}>
          Search this area
        </Button>
      </div>
    </div>
  );
}
