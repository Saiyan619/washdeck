import type { ReactNode } from 'react';

type Props = { title: string; text: string; children?: ReactNode };

// Says why a list is empty and what to do next.
export function EmptyState({ title, text, children }: Props) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-6 sm:p-8">
      <div className="space-y-1">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        <p className="text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}
