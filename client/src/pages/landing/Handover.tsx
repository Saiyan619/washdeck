import { CollectScene, DropOffScene } from './drawings';

export function Handover() {
  return (
    <section className="bg-secondary">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <h2 className="font-heading text-4xl font-bold text-balance">Walk in, or ask the shop to come</h2>
        <div className="mt-10 grid gap-12 md:grid-cols-2 md:gap-10">
          <div>
            <DropOffScene className="w-full" />
            <h3 className="mt-5 font-heading text-2xl font-semibold">Drop it off</h3>
            <p className="mt-1 text-lg">Take your clothes to the shop yourself. The map shows you where it is.</p>
          </div>
          <div>
            <CollectScene className="w-full" />
            <h3 className="mt-5 font-heading text-2xl font-semibold">Ask for collection</h3>
            <p className="mt-1 text-lg">
              Give your address with the order. You and the shop agree the time and any cost.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
