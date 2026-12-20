import { useState } from 'react';
import { Navigate } from 'react-router';
import { ErrorAlert } from '@/components/ErrorAlert';
import { Button } from '@/components/ui/button';
import { useMe, type Role } from '@/lib/me';

const options: { role: Role; title: string; text: string }[] = [
  { role: 'customer', title: 'Customer', text: 'I want to get my laundry done.' },
  { role: 'shop_owner', title: 'Shop owner', text: 'I run a laundry shop.' },
];

export function ChooseRole() {
  const { me, chooseRole } = useMe();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (me.role) return <Navigate to="/home" replace />;

  async function choose(role: Role) {
    setSaving(true);
    setError(null);
    try {
      await chooseRole(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl p-4 pt-12">
      <h1 className="font-heading text-3xl font-semibold">How will you use Washdeck?</h1>
      <p className="mt-1 text-muted-foreground">You can't change this later.</p>
      <div className="my-6 grid gap-4 sm:grid-cols-2">
        {options.map((option) => (
          <Button
            key={option.role}
            disabled={saving}
            onClick={() => choose(option.role)}
            variant="outline"
            className="h-auto flex-col items-start justify-start gap-1 p-6 whitespace-normal"
          >
            <span className="font-heading text-xl font-semibold">{option.title}</span>
            <span className="text-left text-base font-normal text-muted-foreground">{option.text}</span>
          </Button>
        ))}
      </div>
      <ErrorAlert message={error} />
    </main>
  );
}
