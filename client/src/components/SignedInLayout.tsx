import { useAuth, UserButton } from '@clerk/react';
import { useState } from 'react';
import { Link, Navigate, Outlet } from 'react-router';
import { MeProvider } from '../lib/me';
import { Logo } from './Logo';
import { Message } from './Message';

// Where RequireRole puts its links. They depend on the role, which loads after the header shows.
export type NavSlot = HTMLElement | null;

export function SignedInLayout() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [navSlot, setNavSlot] = useState<NavSlot>(null);

  if (!isLoaded) return <Message text="Loading…" />;
  if (!isSignedIn) return <Navigate to="/" replace />;

  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-10 px-4">
          <Link to="/home" className="my-3 rounded-md">
            <Logo />
          </Link>
          {/* Beside the logo on wide screens, on its own row on phones. */}
          <div ref={setNavSlot} className="order-last w-full sm:order-none sm:w-auto" />
          <div className="ml-auto flex">
            <UserButton />
          </div>
        </div>
      </header>
      {/* The key reloads everything if a different account signs in. */}
      <MeProvider key={userId}>
        <Outlet context={navSlot} />
      </MeProvider>
    </>
  );
}
