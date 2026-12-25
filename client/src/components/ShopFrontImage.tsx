import { Shopfront } from '@/pages/landing/drawings';
import { photoSrc } from '@/lib/images';
import { cn } from '@/lib/utils';

type Props = {
  shop: { id: string; frontPhotoId: string | null };
  // The size to fetch, in CSS pixels. The image fills its box either way.
  width: number;
  height: number;
  className?: string;
};

// The shop's front photo, or a drawn shopfront when it has none. Decorative: the shop's name is
// always written next to it.
export function ShopFrontImage({ shop, width, height, className }: Props) {
  if (!shop.frontPhotoId) return <Shopfront id={shop.id} className={className} />;
  return (
    <img
      {...photoSrc(shop.frontPhotoId, width, height)}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className={cn('bg-muted object-cover', className)}
    />
  );
}
