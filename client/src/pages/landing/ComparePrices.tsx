import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { garments, type Garment } from '@/components/garments';
import { Button } from '@/components/ui/button';
import { formatKobo } from '@/lib/money';

// Made-up shops and prices, and labelled that way on the page. Prices are in kobo, Shop A then Shop B.
const items: { name: string; garment: Garment; cloth: string; prices: [number, number]; start: number }[] = [
  { name: 'Shirt', garment: 'shirt', cloth: 'fill-requested-cloth stroke-requested', prices: [50000, 60000], start: 5 },
  { name: 'Trousers', garment: 'trousers', cloth: 'fill-accepted-cloth stroke-accepted', prices: [70000, 60000], start: 1 },
  { name: 'Native wear', garment: 'kaftan', cloth: 'fill-ready-cloth stroke-ready', prices: [150000, 120000], start: 2 },
  { name: 'Duvet', garment: 'duvet', cloth: 'fill-in-progress-cloth stroke-in-progress', prices: [300000, 350000], start: 0 },
];

const MAX_QUANTITY = 20;

export function ComparePrices() {
  const [quantities, setQuantities] = useState(items.map((item) => item.start));

  const totalAt = (shop: 0 | 1) => items.reduce((sum, item, i) => sum + item.prices[shop] * (quantities[i] ?? 0), 0);
  const shops = [
    { name: 'Shop A', distance: '0.6 km away', index: 0 as const, total: totalAt(0) },
    { name: 'Shop B', distance: '2.1 km away', index: 1 as const, total: totalAt(1) },
  ];
  const cheapest = Math.min(totalAt(0), totalAt(1));
  const difference = totalAt(0) - totalAt(1);

  function verdict() {
    if (cheapest === 0) return 'Add some clothes to compare the two shops.';
    if (difference === 0) return 'Both cost the same, and Shop A is closer.';
    if (difference < 0) return `Shop A costs ${formatKobo(-difference)} less, and it's closer.`;
    return `Shop B costs ${formatKobo(difference)} less, but it's 1.5 km further.`;
  }

  const change = (index: number, by: number) =>
    setQuantities((previous) => previous.map((quantity, i) => (i === index ? quantity + by : quantity)));

  return (
    <section className="border-y bg-card">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <h2 className="font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
          Same clothes, different prices
        </h2>
        <p className="mt-3 max-w-xl text-lg text-muted-foreground">
          Every shop lists its own prices. Change the clothes below to see how much the choice matters.
        </p>

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <ul className="divide-y">
            {items.map((item, index) => {
              const quantity = quantities[index] ?? 0;
              return (
                <li key={item.name} className="flex items-center gap-3 py-3 first:pt-0">
                  <svg viewBox="0 0 48 52" className="size-14 shrink-0" aria-hidden>
                    <g
                      className={quantity > 0 ? item.cloth : 'fill-card stroke-input'}
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    >
                      {garments[item.garment]}
                    </g>
                  </svg>
                  <span className="flex-1 text-lg font-medium">{item.name}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Remove one ${item.name}`}
                    disabled={quantity === 0}
                    onClick={() => change(index, -1)}
                  >
                    <Minus />
                  </Button>
                  <span className="w-6 text-center text-lg tabular-nums">{quantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Add one ${item.name}`}
                    disabled={quantity === MAX_QUANTITY}
                    onClick={() => change(index, 1)}
                  >
                    <Plus />
                  </Button>
                </li>
              );
            })}
          </ul>

          <div>
            <div className="grid grid-cols-2 divide-x overflow-hidden rounded-2xl border">
              {shops.map((shop) => {
                const isBest = difference !== 0 && shop.total === cheapest;
                return (
                  <div key={shop.name} className={`p-4 sm:p-6 ${isBest ? 'bg-primary text-primary-foreground' : ''}`}>
                    <h3 className="font-heading text-xl font-semibold">{shop.name}</h3>
                    <p className={isBest ? '' : 'text-muted-foreground'}>{shop.distance}</p>
                    <dl className="mt-5 space-y-2 text-sm sm:text-base">
                      {items.map((item) => (
                        <div key={item.name} className="flex flex-wrap justify-between gap-x-3">
                          <dt>{item.name}</dt>
                          <dd className="tabular-nums">{formatKobo(item.prices[shop.index])}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-6 text-sm">Total</p>
                    <p className="font-heading text-2xl font-bold tabular-nums sm:text-4xl">{formatKobo(shop.total)}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-lg font-medium" aria-live="polite">
              {verdict()}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Example shops and prices. You agree the final price with the shop.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
