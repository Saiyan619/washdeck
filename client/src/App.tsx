import { ClerkFailed, SignIn, SignUp } from '@clerk/react';
import type { ReactNode } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { Logo } from './components/Logo';
import { RequireRole } from './components/RequireRole';
import { SignedInLayout } from './components/SignedInLayout';
import { Toaster } from './components/ui/sonner';
import { useMe } from './lib/me';
import { BrowseShops } from './pages/BrowseShops';
import { ChooseRole } from './pages/ChooseRole';
import { MyShop } from './pages/MyShop';
import { OrderDetail } from './pages/OrderDetail';
import { CustomerOrders, ShopOrders } from './pages/OrderList';
import { ShopDetail } from './pages/ShopDetail';
import { Welcome } from './pages/Welcome';

// Sends a signed-in user to the right place for their role.
function Home() {
  const { me } = useMe();
  if (!me.role) return <Navigate to="/choose-role" replace />;
  return <Navigate to={me.role === 'customer' ? '/customer' : '/shop'} replace />;
}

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
        <Route path="/" element={<Welcome />} />
        <Route path="/sign-in/*" element={<AuthPage><SignIn /></AuthPage>} />
        <Route path="/sign-up/*" element={<AuthPage><SignUp /></AuthPage>} />

        <Route element={<SignedInLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/choose-role" element={<ChooseRole />} />
          <Route element={<RequireRole role="customer" />}>
            <Route path="/customer" element={<BrowseShops />} />
            <Route path="/customer/shops/:id" element={<ShopDetail />} />
            <Route path="/customer/orders" element={<CustomerOrders />} />
            <Route path="/customer/orders/:id" element={<OrderDetail />} />
          </Route>
          <Route element={<RequireRole role="shop_owner" />}>
            <Route path="/shop" element={<MyShop />} />
            <Route path="/shop/orders" element={<ShopOrders />} />
            <Route path="/shop/orders/:id" element={<OrderDetail />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster theme="light" position="top-center" />
    </div>
  );
}
