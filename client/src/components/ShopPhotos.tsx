import { ImagePlus, LoaderCircle } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { errorMessage, useApi } from '@/lib/api';
import { photoSrc, uploadShopPhoto } from '@/lib/images';
import type { PhotoKind, ShopPhoto } from '@/lib/shop';
import { cn } from '@/lib/utils';
import { ErrorAlert } from './ErrorAlert';

const MAX_WORK_PHOTOS = 3;

type Props = { photos: ShopPhoto[]; onChange: () => Promise<void> };

export function ShopPhotos({ photos, onChange }: Props) {
  const api = useApi();
  // What is being uploaded or removed: a kind, or a photo id. One thing at a time.
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const front = photos.find((photo) => photo.kind === 'front');
  const owner = photos.find((photo) => photo.kind === 'owner');
  const work = photos.filter((photo) => photo.kind === 'work');

  async function run(key: string, task: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await task();
      await onChange();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(null);
  }

  const add = (kind: PhotoKind) => (file: File) => run(kind, () => uploadShopPhoto(api, kind, file));
  const remove = (photo: ShopPhoto) => () =>
    run(photo.id, () => api(`/my-shop/photos/${photo.id}`, { method: 'DELETE' }));
  const disabled = busy !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Photos</CardTitle>
        <CardDescription>Customers see these when they look at your shop.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <ErrorAlert message={error} />

        <PhotoGroup title="Shop front" hint="Shown in the shop list and at the top of your shop page.">
          <Slot
            photo={front}
            width={640}
            height={360}
            aspect="aspect-video"
            className="w-full sm:max-w-md"
            addLabel="Add a photo of your shop front"
            busy={busy === 'front' || (front !== undefined && busy === front.id)}
            disabled={disabled}
            onPick={add('front')}
            onRemove={front && remove(front)}
          />
        </PhotoGroup>

        <PhotoGroup
          title="Your work"
          hint={`Finished clothes, folded piles, ironing. Up to ${MAX_WORK_PHOTOS} photos (${work.length} of ${MAX_WORK_PHOTOS} added).`}
        >
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {work.map((photo) => (
              <li key={photo.id}>
                <Slot
                  photo={photo}
                  width={400}
                  height={400}
                  aspect="aspect-square"
                  className="w-full"
                  busy={busy === photo.id}
                  disabled={disabled}
                  onRemove={remove(photo)}
                />
              </li>
            ))}
            {work.length < MAX_WORK_PHOTOS && (
              <li>
                <Slot
                  width={400}
                  height={400}
                  aspect="aspect-square"
                  className="w-full"
                  addLabel="Add a work photo"
                  busy={busy === 'work'}
                  disabled={disabled}
                  onPick={add('work')}
                />
              </li>
            )}
          </ul>
        </PhotoGroup>

        <PhotoGroup
          title="You (optional)"
          hint="A photo of you helps customers know who they're dealing with. Anyone can see it."
        >
          <Slot
            photo={owner}
            width={320}
            height={320}
            aspect="aspect-square"
            className="w-40"
            addLabel="Add your photo"
            busy={busy === 'owner' || (owner !== undefined && busy === owner.id)}
            disabled={disabled}
            onPick={add('owner')}
            onRemove={owner && remove(owner)}
          />
        </PhotoGroup>
      </CardContent>
    </Card>
  );
}

function PhotoGroup({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-heading text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

type SlotProps = {
  photo?: ShopPhoto;
  width: number;
  height: number;
  // The frame's shape, e.g. aspect-video. className sets its width.
  aspect: string;
  className: string;
  addLabel?: string;
  busy: boolean;
  disabled: boolean;
  // Without onPick the photo can only be removed (work photos are not replaced).
  onPick?: (file: File) => void;
  onRemove?: () => void;
};

// One photo with its buttons, or an empty tile that opens the file picker.
function Slot({ photo, width, height, aspect, className, addLabel, busy, disabled, onPick, onRemove }: SlotProps) {
  const input = useRef<HTMLInputElement>(null);

  const picker = onPick && (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        // Cleared so that choosing the same file again still counts as a change.
        event.target.value = '';
        if (file) onPick(file);
      }}
    />
  );

  const overlay = busy && (
    <div
      className="absolute inset-0 flex items-center justify-center gap-2 bg-card/80 text-sm font-medium"
      role="status"
    >
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
      {photo ? 'Working…' : 'Uploading…'}
    </div>
  );

  if (!photo) {
    return (
      <div className={cn('relative', aspect, className)}>
        {picker}
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="flex size-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted p-3 text-center text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
        >
          <ImagePlus className="size-6" aria-hidden />
          {addLabel}
        </button>
        {overlay}
      </div>
    );
  }

  return (
    <div className={className}>
      {picker}
      <div className={cn('relative overflow-hidden rounded-xl bg-muted', aspect)}>
        <img {...photoSrc(photo.publicId, width, height)} alt="" className="size-full object-cover" />
        {overlay}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {onPick && (
          <Button variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
            Replace
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onRemove}>
          Remove
        </Button>
      </div>
    </div>
  );
}
