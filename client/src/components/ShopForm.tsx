import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { errorMessage, useApi } from '@/lib/api';
import type { Location } from '@/lib/geolocation';
import type { Shop } from '@/lib/shop';
import { ErrorAlert } from './ErrorAlert';
import { Field } from './Field';
import { LocationPicker } from './LocationPicker';

type Props = {
  shop?: Shop;
  onSaved: (shop: Shop) => void;
  onCancel?: () => void;
};

// Creates a shop, or edits the one it is given.
export function ShopForm({ shop, onSaved, onCancel }: Props) {
  const api = useApi();
  const [location, setLocation] = useState<Location | null>(shop ? { lat: shop.lat, lng: shop.lng } : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!location) {
      setError('Place the pin on the map to show where your shop is.');
      return;
    }

    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();

    setSaving(true);
    setError(null);
    try {
      const saved = await api<Shop>('/my-shop', {
        method: shop ? 'PATCH' : 'POST',
        body: {
          name: text('name'),
          phone: text('phone'),
          address: text('address'),
          openingHours: text('openingHours') || null,
          ...location,
        },
      });
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="Shop name" name="name" defaultValue={shop?.name} required maxLength={100} />
      <Field label="Phone" name="phone" type="tel" defaultValue={shop?.phone} required maxLength={20} />
      <Field label="Address" name="address" defaultValue={shop?.address} required maxLength={300} />
      <Field
        label="Opening hours"
        hint="Optional"
        name="openingHours"
        placeholder="Mon to Sat, 8am to 6pm"
        defaultValue={shop?.openingHours ?? ''}
        maxLength={300}
      />
      <LocationPicker
        value={location}
        onChange={(picked) => {
          setLocation(picked);
          setError(null);
        }}
      />
      <ErrorAlert message={error} />
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : shop ? 'Save changes' : 'Create shop'}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
