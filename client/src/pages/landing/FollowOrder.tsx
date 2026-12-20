import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { WashingLine } from '@/components/WashingLine';
import type { OrderStatus } from '@/lib/order';

type Step = { status: OrderStatus; title: string; text: string; next: string };

const firstStep: Step = {
  status: 'requested',
  title: 'You send your order',
  text: 'The shop gets an alert with your list of clothes and your name.',
  next: 'the shop accepts',
};

const steps: Step[] = [
  firstStep,
  {
    status: 'accepted',
    title: 'The shop says yes',
    text: "Now you can see each other's phone numbers and agree when to hand over your clothes.",
    next: 'work starts',
  },
  {
    status: 'in_progress',
    title: 'Your clothes are being done',
    text: 'You could cancel until this point. From here, the shop is at work.',
    next: 'clothes are ready',
  },
  {
    status: 'ready',
    title: 'Everything is ready',
    text: "Your order page updates by itself, so you don't have to call and ask.",
    next: 'clothes come back',
  },
  {
    status: 'completed',
    title: 'Folded and back with you',
    text: 'Rate the shop, so the next person knows what to expect.',
    next: 'start again',
  },
];

// The same washing line customers see on a real order.
export function FollowOrder() {
  const [current, setCurrent] = useState(0);
  const step = steps[current] ?? firstStep;

  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-16 sm:py-24">
      <h2 className="max-w-3xl font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
        Follow your clothes from the first message to the folded pile
      </h2>
      <div className="mt-10">
        <WashingLine status={step.status} />
      </div>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
        <div className="min-h-24 max-w-xl" aria-live="polite">
          <h3 className="font-heading text-2xl font-semibold">{step.title}</h3>
          <p className="mt-1 text-lg text-muted-foreground">{step.text}</p>
        </div>
        <Button size="lg" onClick={() => setCurrent((current + 1) % steps.length)}>
          Next: {step.next}
        </Button>
      </div>
    </section>
  );
}
