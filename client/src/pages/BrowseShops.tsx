import { List, LocateFixed, Map as MapIcon, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorAlert } from '@/components/ErrorAlert';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { NearbyMap } from '@/components/NearbyMap';
import { RowList } from '@/components/RowList';
import { ShopRow } from '@/components/ShopRow';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { errorMessage, useApi } from '@/lib/api';
import { findAreas, type Area } from '@/lib/geocode';
import { getCurrentLocation, type Location } from '@/lib/geolocation';
import type { NearbyShop } from '@/lib/shop';
import { useMediaQuery } from '@/lib/useMediaQuery';

const RADIUS_OPTIONS = ['5', '10', '25', '50', '100'];
const DEFAULT_RADIUS = '25';

export function BrowseShops() {
  const api = useApi();
  // The search lives in the URL, so going back from a shop keeps it.
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  // The text shown for the location, such as "Yaba" or "My location".
  const near = params.get('near') ?? '';
  const lat = params.get('lat');
  const lng = params.get('lng');
  const radius = params.get('radius') ?? DEFAULT_RADIUS;
  const view = params.get('view') === 'map' ? 'map' : 'list';
  // Wide screens show the list and the map together.
  const isWide = useMediaQuery('(min-width: 64rem)');
  const center = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null;

  // Null while loading.
  const [shops, setShops] = useState<NearbyShop[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // The places to choose from when an area name matches more than one.
  const [areaChoices, setAreaChoices] = useState<Area[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const query = new URLSearchParams();
    if (q) query.set('q', q);
    if (lat && lng) {
      query.set('lat', lat);
      query.set('lng', lng);
      query.set('radius', radius);
    }

    // Ignores an old answer if the search changed in the meantime.
    let current = true;
    setShops(null);
    setLoadError(null);
    api<NearbyShop[]>(`/shops?${query}`)
      .then((found) => current && setShops(found))
      .catch((err) => current && setLoadError(errorMessage(err)));
    return () => {
      current = false;
    };
  }, [api, q, lat, lng, radius, attempt]);

  // An empty value removes that part of the search.
  function updateSearch(changes: Record<string, string>) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  const placeParams = (label: string, location: Location) => ({
    near: label,
    lat: location.lat.toFixed(5),
    lng: location.lng.toFixed(5),
  });

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = String(form.get('q')).trim();
    const area = String(form.get('near')).trim();
    setLocationError(null);
    setAreaChoices([]);

    if (!area) return updateSearch({ q: text, near: '', lat: '', lng: '' });
    if (area === near) return updateSearch({ q: text });

    setLocating(true);
    try {
      const [first, ...others] = await findAreas(area);
      if (!first) {
        setLocationError(`We couldn't find "${area}". Check the spelling or try a bigger area nearby.`);
      } else if (others.length > 0) {
        updateSearch({ q: text });
        setAreaChoices([first, ...others]);
      } else {
        updateSearch({ q: text, ...placeParams(first.label, first.location) });
      }
    } catch {
      setLocationError("We couldn't look up that area. Please try again.");
    }
    setLocating(false);
  }

  function chooseArea(area: Area) {
    setAreaChoices([]);
    updateSearch(placeParams(area.label, area.location));
  }

  async function findMe() {
    setLocationError(null);
    setAreaChoices([]);
    setLocating(true);
    try {
      updateSearch(placeParams('My location', await getCurrentLocation()));
    } catch {
      setLocationError("We couldn't get your location. Type your area instead.");
    }
    setLocating(false);
  }

  function emptyMessage() {
    if (center) return `There are none within ${radius} km. Try a bigger distance or another area.`;
    if (q) return `Nothing matches "${q}". Check the spelling or try another name.`;
    return 'Shops will appear here as they join.';
  }

  const distance = center && (
    <Select value={radius} onValueChange={(next) => updateSearch({ radius: next })}>
      <SelectTrigger aria-label="Search distance">
        <SelectValue placeholder="Distance" />
      </SelectTrigger>
      <SelectContent>
        {RADIUS_OPTIONS.map((km) => (
          <SelectItem key={km} value={km}>
            Within {km} km
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const count = (
    <p className="text-sm text-muted-foreground" role="status">
      {shops && (shops.length === 1 ? '1 shop' : `${shops.length} shops`)}
    </p>
  );

  const list = (
    <div>
      {!shops && !loadError && (
        <div className="space-y-4" role="status" aria-label="Loading shops">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}
      {shops?.length === 0 && (
        <EmptyState title={q || center ? 'No shops found' : 'No shops yet'} text={emptyMessage()}>
          {(q || center) && (
            <Button variant="outline" onClick={() => updateSearch({ q: '', near: '', lat: '', lng: '' })}>
              Show all shops
            </Button>
          )}
        </EmptyState>
      )}
      {shops && shops.length > 0 && (
        <RowList>
          {shops.map((shop) => (
            <ShopRow key={shop.id} shop={shop} />
          ))}
        </RowList>
      )}
    </div>
  );

  const map = (
    <NearbyMap
      center={center}
      shops={shops ?? []}
      onSearchHere={(location) => updateSearch(placeParams('Map area', location))}
    />
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 py-8">
      <h1 className="font-heading text-3xl font-semibold">Find a laundry shop</h1>

      <form onSubmit={search} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          {/* The keys refill a field when its part of the search changes some other way. */}
          <Field
            key={`q ${q}`}
            label="Shop name or address"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            className="min-w-48 flex-1"
          />
          <Field
            key={`near ${near}`}
            label="Near"
            name="near"
            type="search"
            placeholder="Yaba, Lagos"
            defaultValue={near}
            maxLength={100}
            className="min-w-48 flex-1"
          />
          <Button type="submit" disabled={locating}>
            <Search />
            Search
          </Button>
        </div>
        <Button type="button" variant="outline" onClick={findMe} disabled={locating}>
          <LocateFixed />
          {locating ? 'Finding the place…' : 'Use my location'}
        </Button>
      </form>

      <ErrorAlert message={locationError} />

      {areaChoices.length > 0 && (
        <div className="space-y-2" role="group" aria-label="Choose an area">
          <p className="font-medium">Which one do you mean?</p>
          <div className="flex flex-wrap gap-2">
            {areaChoices.map((area) => (
              <Button
                key={`${area.location.lat},${area.location.lng}`}
                variant="outline"
                className="h-auto text-left whitespace-normal"
                onClick={() => chooseArea(area)}
              >
                {area.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <ErrorAlert message={loadError} />
        {loadError && (
          <Button variant="outline" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </Button>
        )}

        {isWide ? (
          <>
            <div className="flex min-h-10 items-center justify-between gap-3">
              {count}
              {distance}
            </div>
            <div className="grid grid-cols-2 items-start gap-6">
              {list}
              {map}
            </div>
          </>
        ) : (
          <Tabs value={view} onValueChange={(next) => updateSearch({ view: next })} className="gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="list">
                  <List />
                  List
                </TabsTrigger>
                <TabsTrigger value="map">
                  <MapIcon />
                  Map
                </TabsTrigger>
              </TabsList>
              {distance}
            </div>
            {count}
            <TabsContent value="list" className="text-base">
              {list}
            </TabsContent>
            <TabsContent value="map" className="text-base">
              {map}
            </TabsContent>
          </Tabs>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Area search uses data ©{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap
        </a>{' '}
        contributors.
      </p>
    </main>
  );
}
