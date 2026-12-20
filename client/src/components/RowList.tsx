import type { ComponentProps } from 'react';
import { Link } from 'react-router';

// One white surface with a row for each shop or order.
export function RowList(props: ComponentProps<'ul'>) {
  return <ul className="divide-y overflow-hidden rounded-xl border bg-card" {...props} />;
}

export function RowLink(props: ComponentProps<typeof Link>) {
  return (
    <li>
      <Link
        className="block px-4 py-4 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset sm:px-5"
        {...props}
      />
    </li>
  );
}
