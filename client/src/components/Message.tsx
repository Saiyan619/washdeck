import type { ReactNode } from 'react';

export function Message({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      <p className="text-muted-foreground" role="status">
        {text}
      </p>
      {children}
    </div>
  );
}
