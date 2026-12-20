import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ReactNode, Ref } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import pinUrl from '@/assets/pin.svg';
import type { Location } from '@/lib/geolocation';

export const pinIcon = L.icon({
  iconUrl: pinUrl,
  iconSize: [34, 44],
  iconAnchor: [17, 43],
  popupAnchor: [0, -38],
});

// wrap() keeps the longitude valid if the map was scrolled past the date line.
export function toLocation(point: L.LatLng): Location {
  const { lat, lng } = point.wrap();
  return { lat, lng };
}

type Props = {
  center: Location;
  zoom: number;
  className: string;
  ref?: Ref<L.Map>;
  children?: ReactNode;
};

export function BaseMap({ center, zoom, className, ref, children }: Props) {
  return (
    // isolate keeps the map's layers from covering menus.
    <div className="isolate overflow-hidden rounded-xl border">
      <MapContainer ref={ref} center={center} zoom={zoom} className={className}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {children}
      </MapContainer>
    </div>
  );
}
