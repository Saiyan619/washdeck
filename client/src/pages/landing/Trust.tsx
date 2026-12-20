const facts = [
  {
    title: 'Only customers can rate',
    text: 'A shop can be rated once per order, and only after the order is finished.',
  },
  {
    title: 'Your number stays private',
    text: 'A shop sees your phone number only after it accepts your order. You see theirs at the same time.',
  },
  {
    title: 'You pay the shop, not us',
    text: 'Washdeck never asks for your card. You see an estimate first, then pay the shop directly.',
  },
];

export function Trust() {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20">
      <h2 className="font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
        You're handing over your clothes. You should know who to.
      </h2>
      <dl className="divide-y">
        {facts.map((fact) => (
          <div key={fact.title} className="py-6 first:pt-0 last:pb-0">
            <dt className="font-heading text-2xl font-semibold">{fact.title}</dt>
            <dd className="mt-1 text-lg text-muted-foreground">{fact.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
