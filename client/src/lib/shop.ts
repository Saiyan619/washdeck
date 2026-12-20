export type Service = { id: string; name: string; price: number; isActive: boolean };

export type Shop = {
  id: string;
  name: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
  openingHours: string | null;
  isOpen: boolean;
};

// What the owner sees.
export type MyShop = Shop & { services: Service[] };

// What customers see. The phone number comes with an accepted order.
export type PublicShop = Omit<Shop, 'phone'> & {
  // Null until the first review.
  averageRating: number | null;
  reviewCount: number;
};
export type NearbyShop = PublicShop & { distanceKm: number | null };
export type ShopDetails = PublicShop & { services: Omit<Service, 'isActive'>[] };

export const formatDistance = (km: number) =>
  km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m away` : `${km.toFixed(1)} km away`;
