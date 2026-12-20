import { Navigate, NavLink, Outlet } from 'react-router';
import { useMe, type Role } from '@/lib/me';
import { RealtimeProvider } from '@/lib/realtime';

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
  if (me.role !== role) return <Navigate to="/home" replace />;

  return (
    <RealtimeProvider>
      <nav className="flex gap-6 border-b px-4">
        {links[role].map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end
            className="border-b-2 border-transparent py-3 text-sm font-medium text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </RealtimeProvider>
  );
}
