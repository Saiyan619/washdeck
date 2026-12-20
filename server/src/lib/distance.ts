export type Point = { lat: number; lng: number };

const EARTH_RADIUS_KM = 6371;
const KM_PER_DEGREE = (Math.PI * EARTH_RADIUS_KM) / 180;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

// Haversine formula.
export function distanceKm(a: Point, b: Point): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// A rough box around the circle, so the database can use its index before the exact check.
// Doesn't handle searches that cross the poles or the date line.
export function boundingBox(center: Point, radiusKm: number) {
  const latDelta = (radiusKm / KM_PER_DEGREE) * 1.01;
  // Degrees of longitude shrink towards the poles, so use the box's edge furthest from the equator.
  const widestLat = Math.min(89, Math.abs(center.lat) + latDelta);
  const lngDelta = latDelta / Math.cos(toRadians(widestLat));
  return {
    minLat: center.lat - latDelta,
    maxLat: center.lat + latDelta,
    minLng: center.lng - lngDelta,
    maxLng: center.lng + lngDelta,
  };
}
