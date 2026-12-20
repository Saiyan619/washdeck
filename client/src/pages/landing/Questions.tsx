import { ChevronDown } from 'lucide-react';

const questions = [
  {
    question: 'Is the price I see the final price?',
    answer:
      "It's an estimate from the shop's own price list. You and the shop agree the final price, for example if something needs extra care.",
  },
  {
    question: 'How do I pay?',
    answer: 'You pay the shop directly, in whatever way you both agree. There is no payment on Washdeck.',
  },
  {
    question: 'Who picks up and brings back my clothes?',
    answer:
      'You or the shop. Washdeck has no drivers. If you ask for collection, you arrange the time and any cost with the shop by phone.',
  },
  {
    question: 'Can I cancel or change an order?',
    answer:
      "You can cancel until the shop starts work. An order can't be edited after you send it, so cancel it and send a new one.",
  },
  {
    question: 'What if the shop says no?',
    answer: 'You see it on your order straight away, and you can send a new order to another shop.',
  },
];

export function Questions() {
  return (
    <section
      id="questions"
      className="mx-auto grid max-w-6xl scroll-mt-4 gap-8 px-4 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-20"
    >
      <h2 className="font-heading text-4xl leading-tight font-bold text-balance">
        Good questions before you send your clothes
      </h2>
      <div className="divide-y border-y">
        {questions.map(({ question, answer }) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-5 text-lg font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
              {question}
              <ChevronDown className="size-5 shrink-0 text-primary group-open:rotate-180" aria-hidden />
            </summary>
            <p className="max-w-2xl pb-6 text-lg text-muted-foreground">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
