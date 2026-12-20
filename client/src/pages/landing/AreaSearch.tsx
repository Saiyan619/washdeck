import { LocateFixed, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { findAreas, type Area } from '@/lib/geocode';
import { getCurrentLocation } from '@/lib/geolocation';

type Props = { onSearch: (area: Area) => void; className?: string };

export function AreaSearch({ onSearch, className }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The places to choose from when the name matches more than one.
  const [choices, setChoices] = useState<Area[]>([]);

  async function run(task: () => Promise<void>, problem: string) {
    setBusy(true);
    setError(null);
    setChoices([]);
    try {
      await task();
    } catch {
      setError(problem);
    }
    setBusy(false);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('area')).trim();
    if (!name) {
      setError('Type your area first, such as Yaba.');
      return;
    }
    void run(async () => {
      const [first, ...others] = await findAreas(name);
      if (!first) setError(`We couldn't find "${name}". Check the spelling or try a bigger area nearby.`);
      else if (others.length > 0) setChoices([first, ...others]);
      else onSearch(first);
    }, "We couldn't look up that area. Please try again.");
  }

  const findMe = () =>
    run(
      async () => onSearch({ label: 'you', location: await getCurrentLocation() }),
      "We couldn't get your location. Type your area instead.",
    );

  return (
    <div className={className}>
      <form onSubmit={search} role="search" className="rounded-2xl border border-input bg-card p-2">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            name="area"
            type="search"
            aria-label="Your area"
            placeholder="Your area, such as Yaba"
            maxLength={100}
            className="h-12 flex-1 border-transparent md:text-base"
          />
          <Button type="submit" size="lg" disabled={busy}>
            <Search />
            {busy ? 'Looking…' : 'Find shops'}
          </Button>
        </div>
      </form>
      <Button type="button" variant="link" onClick={findMe} disabled={busy} className="mt-1 px-1 text-base">
        <LocateFixed />
        Use my location
      </Button>
      <ErrorAlert message={error} />
      {choices.length > 0 && (
        <div className="rounded-xl border bg-card p-4" role="group" aria-label="Choose an area">
          <p className="font-medium">Which one do you mean?</p>
          <div className="mt-2 flex flex-col items-start gap-2">
            {choices.map((area) => (
              <Button
                key={`${area.location.lat},${area.location.lng}`}
                variant="outline"
                className="h-auto min-h-10 py-2 text-left whitespace-normal"
                onClick={() => {
                  setChoices([]);
                  onSearch(area);
                }}
              >
                {area.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
