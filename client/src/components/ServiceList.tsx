import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { errorMessage, useApi } from '@/lib/api';
import { formatKobo, nairaToKobo } from '@/lib/money';
import type { Service } from '@/lib/shop';
import { ErrorAlert } from './ErrorAlert';
import { Field } from './Field';

type ServiceValues = { name: string; price: number };

type ServiceFormProps = {
  service?: Service;
  onSave: (values: ServiceValues) => Promise<void>;
  onCancel?: () => void;
};

function ServiceForm({ service, onSave, onCancel }: ServiceFormProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const price = nairaToKobo(String(form.get('price')));
    if (!price) {
      setError('Enter a price such as 500 or 1,500.50');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({ name: String(form.get('name')), price });
      formElement.reset();
    } catch (err) {
      setError(errorMessage(err));
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field
          label="Service"
          name="name"
          placeholder="Shirt"
          defaultValue={service?.name}
          required
          maxLength={100}
          className="min-w-40 flex-1"
        />
        <Field
          label="Price (₦)"
          name="price"
          inputMode="decimal"
          placeholder="500"
          defaultValue={service && service.price / 100}
          required
          className="w-32"
        />
        <Button type="submit" disabled={saving}>
          {service ? 'Save' : 'Add'}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
      <ErrorAlert message={error} />
    </form>
  );
}

type ServiceListProps = { services: Service[]; onChange: () => Promise<void> };

export function ServiceList({ services, onChange }: ServiceListProps) {
  const api = useApi();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(values: ServiceValues) {
    await api('/my-shop/services', { method: 'POST', body: values });
    await onChange();
  }

  async function edit(id: string, values: ServiceValues) {
    await api(`/my-shop/services/${id}`, { method: 'PATCH', body: values });
    await onChange();
    setEditingId(null);
  }

  async function toggle({ id, isActive }: Service) {
    setError(null);
    try {
      await api(`/my-shop/services/${id}`, { method: 'PATCH', body: { isActive: !isActive } });
      await onChange();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Services and prices</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {services.length === 0 && <p className="text-muted-foreground">No services yet. Add your first one below.</p>}
        <ul className="divide-y">
          {services.map((service) => (
            <li key={service.id} className="py-3 first:pt-0">
              {editingId === service.id ? (
                <ServiceForm
                  service={service}
                  onSave={(values) => edit(service.id, values)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <div className={`min-w-40 flex-1 ${service.isActive ? '' : 'text-muted-foreground'}`}>
                    <p className="font-medium">
                      {service.name}
                      {!service.isActive && (
                        <Badge variant="secondary" className="ml-2">
                          Hidden
                        </Badge>
                      )}
                    </p>
                    <p>{formatKobo(service.price)}</p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => setEditingId(service.id)}>
                    Edit
                  </Button>
                  <Button type="button" variant="outline" onClick={() => toggle(service)}>
                    {service.isActive ? 'Hide' : 'Show'}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <ErrorAlert message={error} />
        <ServiceForm onSave={add} />
      </CardContent>
    </Card>
  );
}
