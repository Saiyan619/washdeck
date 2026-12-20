import { Minus, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage, useApi } from '@/lib/api';
import { useMe } from '@/lib/me';
import { formatKobo } from '@/lib/money';
import type { HandoffType } from '@/lib/order';
import type { ShopDetails } from '@/lib/shop';
import { ErrorAlert } from './ErrorAlert';
import { Field } from './Field';

const MAX_QUANTITY = 100;

export function OrderForm({ shop }: { shop: ShopDetails }) {
  const api = useApi();
  const navigate = useNavigate();
  const { me, saveDetails } = useMe();
  // Asked for before the first order, then filled in from the account.
  const [editingDetails, setEditingDetails] = useState(!me.name || !me.phone);
  // Service id to quantity.
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [handoffType, setHandoffType] = useState<HandoffType>('drop_off');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quantityOf = (serviceId: string) => quantities[serviceId] ?? 0;
  const chosen = shop.services.filter((service) => quantityOf(service.id) > 0);
  // Shown for convenience. The server works out the real total.
  const estimate = chosen.reduce((sum, service) => sum + service.price * quantityOf(service.id), 0);

  function change(serviceId: string, by: number) {
    setQuantities((previous) => ({ ...previous, [serviceId]: (previous[serviceId] ?? 0) + by }));
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      if (editingDetails) {
        await saveDetails({ name: String(form.get('name')), phone: String(form.get('phone')) });
        setEditingDetails(false);
      }
      const order = await api<{ id: string }>('/orders', {
        method: 'POST',
        body: {
          shopId: shop.id,
          handoffType,
          note: note.trim() || null,
          items: chosen.map((service) => ({ serviceId: service.id, quantity: quantityOf(service.id) })),
        },
      });
      navigate(`/customer/orders/${order.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  }

  return (
    <form onSubmit={send}>
      <Card>
        <CardHeader>
          <CardTitle>Choose your services</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ul className="divide-y">
            {shop.services.map((service) => {
              const quantity = quantityOf(service.id);
              return (
                <li key={service.id} className={`-mx-5 flex items-center justify-between gap-4 px-5 py-3 ${quantity > 0 ? 'bg-accent' : ''}`}>
                  <div className="min-w-0">
                    <p className="font-medium">{service.name}</p>
                    <p className="text-sm text-muted-foreground">{formatKobo(service.price)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Remove one ${service.name}`}
                      disabled={quantity === 0}
                      onClick={() => change(service.id, -1)}
                    >
                      <Minus />
                    </Button>
                    <span className="w-8 text-center tabular-nums" aria-live="polite">
                      {quantity}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Add one ${service.name}`}
                      disabled={quantity === MAX_QUANTITY}
                      onClick={() => change(service.id, 1)}
                    >
                      <Plus />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <RadioGroup
            value={handoffType}
            onValueChange={(value) => setHandoffType(value as HandoffType)}
            aria-label="How will the shop get your laundry?"
          >
            <p className="text-sm font-medium">How will the shop get your laundry?</p>
            <Label className="font-normal">
              <RadioGroupItem value="drop_off" />
              I'll drop it off
            </Label>
            <Label className="font-normal">
              <RadioGroupItem value="shop_collects" />
              Ask the shop to collect it
            </Label>
          </RadioGroup>

          <div className="space-y-2">
            <Label htmlFor="note">
              Note to the shop <span className="font-normal text-muted-foreground">Optional</span>
            </Label>
            <Textarea
              id="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              aria-describedby="note-hint"
            />
            <p id="note-hint" className="text-sm text-muted-foreground">
              {handoffType === 'shop_collects'
                ? 'Include the address to collect from.'
                : 'Anything the shop should know, such as stains or delicate items.'}
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Your details</p>
                <p className="text-sm text-muted-foreground">
                  {editingDetails
                    ? 'The shop sees your name now, and your phone number if it accepts.'
                    : `${me.name}, ${me.phone}`}
                </p>
              </div>
              {!editingDetails && (
                <Button type="button" variant="outline" onClick={() => setEditingDetails(true)}>
                  Change
                </Button>
              )}
            </div>
            {editingDetails && (
              <div className="flex flex-wrap gap-3">
                <Field
                  label="Name"
                  name="name"
                  autoComplete="name"
                  defaultValue={me.name ?? ''}
                  required
                  maxLength={100}
                  className="min-w-48 flex-1"
                />
                <Field
                  label="Phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  defaultValue={me.phone ?? ''}
                  required
                  maxLength={20}
                  className="min-w-48 flex-1"
                />
              </div>
            )}
          </div>

          <ErrorAlert message={error} />

          <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
            <div>
              <p className="font-heading text-xl font-semibold">Estimated total: {formatKobo(estimate)}</p>
              <p className="text-sm text-muted-foreground">You agree the final price and pay the shop directly.</p>
            </div>
            <Button type="submit" size="lg" disabled={sending || chosen.length === 0}>
              {sending ? 'Sending…' : 'Send order request'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
