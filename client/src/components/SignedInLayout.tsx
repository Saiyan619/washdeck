import { useAuth, UserButton } from '@clerk/react';
import { Navigate, Outlet } from 'react-router';
import { MeProvider } from '../lib/me';
import { Message } from './Message';

export function SignedInLayout() {
  const { isLoaded, isSignedIn, userId } = useAuth();

  if (!isLoaded) return <Message text="Loading…" />;
  if (!isSignedIn) return <Navigate to="/" replace />;

  return (
    <>
      <header className="flex items-center justify-between border-b bg-background px-4 py-3">
        <span className="font-semibold">Washdeck</span>
        <UserButton />
      </header>
      {/* The key reloads everything if a different account signs in. */}
      <MeProvider key={userId}>
        <Outlet />
      </MeProvider>
    </>
  );
}
