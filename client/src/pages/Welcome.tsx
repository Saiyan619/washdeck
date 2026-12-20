import { useAuth } from '@clerk/react';
import { Link, Navigate } from 'react-router';
import { Logo } from '@/components/Logo';
import { Message } from '@/components/Message';
import { Button } from '@/components/ui/button';

export function Welcome() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return <Message text="Loading…" />;
  if (isSignedIn) return <Navigate to="/home" replace />;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-4 text-center">
      <Logo />
      <h1 className="max-w-md font-heading text-4xl font-semibold text-balance">
        Find a laundry shop near you, or list your own.
      </h1>
      <div className="flex gap-3">
        <Button asChild size="lg">
          <Link to="/sign-up">Sign up</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/sign-in">Sign in</Link>
        </Button>
      </div>
    </main>
  );
}
