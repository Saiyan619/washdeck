export type Service = { id: string; name: string; price: number; isActive: boolean };

// Stored in Cloudinary. A shop has at most 1 front, 1 owner and 3 work photos.
export type PhotoKind = 'front' | 'owner' | 'work';
export type ShopPhoto = { id: string; kind: PhotoKind; publicId: string; width: number; height: number };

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
export type MyShop = Shop & { services: Service[]; photos: ShopPhoto[] };

// What customers see. The phone number comes with an accepted order.
export type PublicShop = Omit<Shop, 'phone'> & {
  // Null until the first review.
  averageRating: number | null;
  reviewCount: number;
  // Cloudinary's id for the shop front photo. Null when the shop has none.
  frontPhotoId: string | null;
};
export type NearbyShop = PublicShop & { distanceKm: number | null };
export type ShopDetails = PublicShop & { services: Omit<Service, 'isActive'>[]; photos: ShopPhoto[] };

export const formatDistance = (km: number) =>
  km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)} m away` : `${km.toFixed(1)} km away`;
