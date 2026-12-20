import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
import type { ReactNode, Ref } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import type { Location } from '@/lib/geolocation';

// Leaflet can't find its own marker images once Vite has bundled them.
export const pinIcon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [0, -36],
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
    <div className="isolate overflow-hidden rounded-lg border">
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
