import type L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { Marker, useMapEvents } from 'react-leaflet';
import { Button } from '@/components/ui/button';
import { getCurrentLocation, LAGOS, type Location } from '@/lib/geolocation';
import { ErrorAlert } from './ErrorAlert';
import { BaseMap, pinIcon, toLocation } from './map';

type Props = { value: Location | null; onChange: (location: Location) => void };

function ClickToPlace({ onChange }: Pick<Props, 'onChange'>) {
  useMapEvents({ click: (event) => onChange(toLocation(event.latlng)) });
  return null;
}

export function LocationPicker({ value, onChange }: Props) {
  const [map, setMap] = useState<L.Map | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  async function findMe() {
    setError(null);
    setLocating(true);
    try {
      const location = await getCurrentLocation();
      onChange(location);
      map?.setView(location, 17);
    } catch {
      setError("We couldn't get your location. Tap the map instead.");
    }
    setLocating(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Location</p>
          <p className="text-sm text-muted-foreground">Tap the map to place the pin, or drag it.</p>
        </div>
        <Button type="button" variant="outline" onClick={findMe} disabled={locating}>
          <LocateFixed />
          {locating ? 'Finding you…' : 'Use my location'}
        </Button>
      </div>
      <ErrorAlert message={error} />
      <BaseMap ref={setMap} center={value ?? LAGOS} zoom={value ? 16 : 11} className="h-72">
        <ClickToPlace onChange={onChange} />
        {value && (
          <Marker
            position={value}
            icon={pinIcon}
            draggable
            eventHandlers={{ dragend: (event) => onChange(toLocation(event.target.getLatLng())) }}
          />
        )}
      </BaseMap>
    </div>
  );
}
