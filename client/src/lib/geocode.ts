import type { Location } from './geolocation';

export type Area = { label: string; location: Location };

type NominatimResult = { lat: string; lon: string; category: string; display_name: string };

// Looks up an area in Nigeria with OpenStreetMap's Nominatim. Names repeat (there is a Yaba in
// Lagos and another in Katsina), so this returns every match for the customer to choose from.
// Its usage policy allows light use only, so call this when the user submits, never while typing.
export async function findAreas(text: string): Promise<Area[]> {
  const query = new URLSearchParams({ q: text, countrycodes: 'ng', format: 'jsonv2', limit: '8' });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${query}`);
  if (!res.ok) throw new Error(`Area lookup failed (${res.status})`);

  const results = (await res.json()) as NominatimResult[];
  // Towns and suburbs, if there are any, rather than stations or shops with the same name.
  const places = results.filter(({ category }) => category === 'place' || category === 'boundary');

  return (places.length > 0 ? places : results).map((result) => ({
    // "Yaba, Lagos Mainland, Lagos, 102215, Nigeria" becomes "Yaba, Lagos Mainland, Lagos".
    label: result.display_name.replace(/(, \d+)?, Nigeria$/, ''),
    location: { lat: Number(result.lat), lng: Number(result.lon) },
  }));
}
