import { ClerkProvider } from '@clerk/react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useNavigate } from 'react-router';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Clerk's screens use the colours and fonts from index.css.
const appearance = {
  variables: {
    colorPrimary: 'var(--primary)',
    colorForeground: 'var(--foreground)',
    colorMutedForeground: 'var(--muted-foreground)',
    colorDanger: 'var(--destructive)',
    fontFamily: "'Geist Variable', sans-serif",
  },
  // Flat, like the rest of the app.
  elements: {
    cardBox: { boxShadow: 'none', border: '1px solid var(--border)' },
    formButtonPrimary: { boxShadow: 'none', '&::after': { display: 'none' } },
  },
};

// Lets Clerk change pages through React Router instead of reloading.
function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <ClerkProvider
      publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY}
      appearance={appearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/home"
      signUpFallbackRedirectUrl="/home"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
