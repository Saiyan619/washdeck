import { useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatKobo } from '@/lib/money';

type Answer = 'waiting' | 'accepted' | 'declined';

const order = [
  { name: 'Shirt', quantity: 4, price: 50000 },
  { name: 'Native wear', quantity: 2, price: 150000 },
];
const total = order.reduce((sum, item) => sum + item.price * item.quantity, 0);

const answers: Record<Answer, { label: string; badge: string; text: string }> = {
  waiting: {
    label: 'New request',
    badge: 'bg-requested-tint text-requested',
    text: 'An order comes in. What would you do?',
  },
  accepted: {
    label: 'Accepted',
    badge: 'bg-accepted-tint text-accepted',
    text: "You'd now see the customer's phone number, and they'd see yours.",
  },
  declined: {
    label: 'Declined',
    badge: 'bg-stopped-tint text-stopped',
    text: 'The customer would see it straight away and could try another shop.',
  },
};

export function ForShops() {
  const [answer, setAnswer] = useState<Answer>('waiting');
  const { label, badge, text } = answers[answer];

  return (
    <section id="for-shops" className="bg-primary-hover text-primary-foreground">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:py-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
        <div>
          <h2 className="font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
            Run a laundry shop? Let your street find you.
          </h2>
          <p className="mt-4 max-w-lg text-lg">
            Put your shop on the map with your own services and prices. Orders arrive with a sound, so you can keep
            working.
          </p>
          <ul className="mt-6 max-w-lg list-disc space-y-2 pl-5 text-lg marker:text-accent">
            <li>You choose which orders to accept.</li>
            <li>You can pause new orders when you're full.</li>
            <li>Customers pay you directly.</li>
          </ul>
          <Button asChild size="lg" className="mt-8 bg-card text-foreground hover:bg-accent">
            <Link to="/sign-up">List your shop</Link>
          </Button>
        </div>

        <div className="rounded-2xl bg-card p-5 text-foreground sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-heading text-2xl font-semibold">Example order</h3>
            <Badge className={badge}>{label}</Badge>
          </div>
          <ul className="mt-4 divide-y">
            {order.map((item) => (
              <li key={item.name} className="flex justify-between gap-4 py-3">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span className="font-medium tabular-nums">{formatKobo(item.price * item.quantity)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 pt-4 font-heading text-xl font-semibold">
              <span>Estimated total</span>
              <span className="tabular-nums">{formatKobo(total)}</span>
            </li>
          </ul>
          <p className="mt-6 min-h-12 text-muted-foreground" aria-live="polite">
            {text}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {answer === 'waiting' ? (
              <>
                <Button onClick={() => setAnswer('accepted')}>Accept order</Button>
                <Button variant="outline" onClick={() => setAnswer('declined')}>
                  Decline
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setAnswer('waiting')}>
                Start again
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
