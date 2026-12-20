type Testimonial = { quote: string; name: string; detail: string };

// Add real customer quotes here, with their permission. The section stays hidden until there is one.
const testimonials: Testimonial[] = [];

// Shows the layout while developing. The live site is built without these.
const samples: Testimonial[] = import.meta.env.DEV
  ? [
      {
        quote: 'A real customer quote goes here. Two sentences about one order work best.',
        name: 'Customer name',
        detail: 'their area',
      },
      { quote: 'A second, shorter quote goes here.', name: 'Customer name', detail: 'their area' },
      { quote: 'A shop owner could say what changed for them.', name: 'Owner name', detail: 'their shop' },
    ]
  : [];

export function Testimonials() {
  const isPreview = testimonials.length === 0;
  if (isPreview && !import.meta.env.DEV) return null;
  const [first, ...others] = isPreview ? samples : testimonials;

  return (
    <section className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <h2 className="font-heading text-4xl font-bold">What people say</h2>
        {isPreview && (
          <p className="mt-3 inline-block rounded-md bg-stopped-tint px-3 py-1 text-sm font-medium text-stopped">
            Layout preview. Visitors won't see this section until you add real quotes.
          </p>
        )}
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-20">
          {first && <Quote {...first} large />}
          <div className="space-y-8">
            {others.map((testimonial) => (
              <Quote key={testimonial.quote} {...testimonial} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Quote({ quote, name, detail, large }: Testimonial & { large?: boolean }) {
  return (
    <figure>
      <blockquote
        className={large ? 'font-heading text-3xl leading-snug font-semibold text-balance sm:text-4xl' : 'text-lg'}
      >
        “{quote}”
      </blockquote>
      <figcaption className="mt-3">
        <span className="font-semibold">{name}</span>
        <span className="text-muted-foreground">, {detail}</span>
      </figcaption>
    </figure>
  );
}
