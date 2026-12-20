import { Star } from 'lucide-react';

const STARS = [1, 2, 3, 4, 5];

const starClass = (filled: boolean) =>
  filled ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground';

// A shop's average, such as "4.3 (12 reviews)".
export function ShopRating({ average, count }: { average: number | null; count: number }) {
  if (average === null) return <span className="text-sm text-muted-foreground">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className={`size-4 ${starClass(true)}`} aria-hidden />
      <span className="font-medium">{average.toFixed(1)}</span>
      <span className="text-muted-foreground">
        ({count} {count === 1 ? 'review' : 'reviews'})
      </span>
    </span>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${rating} out of 5 stars`}>
      {STARS.map((star) => (
        <Star key={star} className={`size-5 ${starClass(star <= rating)}`} />
      ))}
    </span>
  );
}

type StarInputProps = { value: number; onChange: (rating: number) => void };

// Real radio buttons underneath, so it works with a keyboard and screen readers.
export function StarInput({ value, onChange }: StarInputProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Your rating</legend>
      <div className="flex">
        {STARS.map((star) => (
          <label key={star} className="cursor-pointer rounded-md p-1 has-focus-visible:ring-3 has-focus-visible:ring-ring">
            <input
              type="radio"
              name="rating"
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              className="sr-only"
            />
            <Star className={`size-8 ${starClass(star <= value)}`} aria-hidden />
            <span className="sr-only">{star === 1 ? '1 star' : `${star} stars`}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
