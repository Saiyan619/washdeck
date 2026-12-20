import { ClerkFailed, SignIn, SignUp } from '@clerk/react';
import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Route, Routes } from 'react-router';
import { Logo } from './components/Logo';
import { Message } from './components/Message';
import { Landing } from './pages/landing/Landing';

// Loaded separately, so visitors don't download the maps and order screens to read the front page.
const SignedInApp = lazy(() => import('./SignedInApp'));

function AuthPage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-4">
      <Link to="/" className="rounded-md">
        <Logo />
      </Link>
      {children}
    </main>
  );
}

export function App() {
  return (
    <div className="min-h-screen">
      <ClerkFailed>
        <p className="bg-destructive/10 p-3 text-center text-destructive" role="alert">
          Sign-in couldn't load. Check your connection and reload the page.
        </p>
      </ClerkFailed>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sign-in/*" element={<AuthPage><SignIn /></AuthPage>} />
        <Route path="/sign-up/*" element={<AuthPage><SignUp /></AuthPage>} />

        <Route
          path="*"
          element={
            <Suspense fallback={<Message text="Loading…" />}>
              <SignedInApp />
            </Suspense>
          }
        />
      </Routes>
    </div>
  );
}
