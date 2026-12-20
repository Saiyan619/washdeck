export type Location = { lat: number; lng: number };

// Where the maps start when we don't know where the user is.
export const LAGOS: Location = { lat: 6.5244, lng: 3.3792 };

// Asks the browser for the user's position. Rejects if they refuse or it can't be found.
export function getCurrentLocation(): Promise<Location> {
  return new Promise((resolve, reject) => {
    // The browser's own timeout doesn't cover an unanswered permission prompt.
    setTimeout(() => reject(new Error('Finding the location took too long')), 12_000);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  });
}
