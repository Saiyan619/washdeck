import { createPortal } from 'react-dom';
import { Navigate, NavLink, Outlet, useOutletContext } from 'react-router';
import { useMe, type Role } from '@/lib/me';
import { RealtimeProvider } from '@/lib/realtime';
import type { NavSlot } from './SignedInLayout';

const links: Record<Role, { to: string; label: string }[]> = {
  customer: [
    { to: '/customer', label: 'Find a shop' },
    { to: '/customer/orders', label: 'My orders' },
  ],
  shop_owner: [
    { to: '/shop', label: 'My shop' },
    { to: '/shop/orders', label: 'Orders' },
  ],
};

// For navigation only. The server enforces roles.
export function RequireRole({ role }: { role: Role }) {
  const { me } = useMe();
  const navSlot = useOutletContext<NavSlot>();
  if (me.role !== role) return <Navigate to="/home" replace />;

  const nav = (
    <nav className="flex gap-6">
      {links[role].map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          className="-mb-px border-b-3 border-transparent py-3 font-medium text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-primary sm:py-4"
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <RealtimeProvider>
      {navSlot && createPortal(nav, navSlot)}
      <Outlet />
    </RealtimeProvider>
  );
}
