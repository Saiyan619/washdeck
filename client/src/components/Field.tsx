import { useId, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = ComponentProps<typeof Input> & { label: string; hint?: string };

export function Field({ label, hint, className = '', ...props }: Props) {
  const id = useId();
  return (
    <div className={`space-y-2 ${className}`}>
      <Label htmlFor={id}>
        {label}
        {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
      </Label>
      <Input id={id} {...props} />
    </div>
  );
}
