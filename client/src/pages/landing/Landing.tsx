import { useAuth } from '@clerk/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api';
import type { Area } from '@/lib/geocode';
import type { NearbyShop } from '@/lib/shop';
import { AreaSearch } from './AreaSearch';
import { ComparePrices } from './ComparePrices';
import { FoldedPile, Street } from './drawings';
import { FollowOrder } from './FollowOrder';
import { ForShops } from './ForShops';
import { Handover } from './Handover';
import { Questions } from './Questions';
import { SEARCH_RADIUS_KM, ShopResults } from './ShopResults';
import { Testimonials } from './Testimonials';
import { Trust } from './Trust';

const links = [
  { href: '#shops', label: 'Shops' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#for-shops', label: 'For shop owners' },
  { href: '#questions', label: 'Questions' },
];

export function Landing() {
  const { isLoaded, isSignedIn } = useAuth();
  // Null until the visitor searches. Every shop shows before that.
  const [area, setArea] = useState<Area | null>(null);
  // Null while loading.
  const [shops, setShops] = useState<NearbyShop[] | null>(null);
  const [failed, setFailed] = useState(false);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    const query = area
      ? `?${new URLSearchParams({
          lat: String(area.location.lat),
          lng: String(area.location.lng),
          radius: String(SEARCH_RADIUS_KM),
        })}`
      : '';
    const get = () => apiRequest<NearbyShop[]>(`/shops${query}`, { token: null });
    setShops(null);
    setFailed(false);
    try {
      // The server may be waking up, so a first failure gets one more try.
      const found = await get().catch(get);
      if (request === latestRequest.current) setShops(found);
    } catch {
      if (request === latestRequest.current) setFailed(true);
    }
  }, [area]);

  useEffect(() => {
    void load();
  }, [load]);

  // After the render, because the list of matching areas closes and the page gets shorter.
  useEffect(() => {
    if (area) document.getElementById('shops')?.scrollIntoView();
  }, [area]);

  // The page shows before Clerk has loaded, so visitors never wait for it.
  if (isLoaded && isSignedIn) return <Navigate to="/home" replace />;

  return (
    <>
      <header id="top" className="bg-accent">
        <div className="mx-auto flex max-w-6xl items-center gap-8 px-4 py-4">
          <a href="#top" className="rounded-md">
            <Logo />
          </a>
          <nav className="hidden gap-6 font-medium lg:flex" aria-label="On this page">
            {links.map(({ href, label }) => (
              <a key={href} href={href} className="rounded-md hover:text-primary">
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button asChild variant="ghost" className="px-3 text-base">
              <Link to="/sign-in">Sign in</Link>
            </Button>
            <Button asChild className="hidden text-base sm:inline-flex">
              <Link to="/sign-up">Sign up</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-accent">
          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-8 sm:pt-12 lg:pb-[24vw]">
            {/* Narrow enough on wide screens to stay clear of the tall building beside it. */}
            <div className="max-w-xl lg:max-w-[26rem] xl:max-w-[29rem] 2xl:max-w-[27rem]">
              <h1 className="w-max max-w-full font-heading text-5xl leading-[1.02] font-bold text-balance sm:text-6xl lg:max-w-none xl:text-7xl">
                Find a laundry
                <br />
                shop near you
              </h1>
              <p className="mt-4 text-lg text-pretty sm:text-xl">
                See prices before you go, send your order, and know when your clothes are ready.
              </p>
              <AreaSearch className="mt-6" onSearch={setArea} />
            </div>
          </div>
          {/* Phones show the part of the street with the keke, between the two tall buildings. */}
          <div className="relative mt-8 h-72 sm:h-[26rem] lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:h-auto">
            <Street className="absolute right-[min(0px,calc(50%-229px))] bottom-0 h-full w-auto max-w-none lg:static lg:h-auto lg:w-full" />
          </div>
        </section>

        <ShopResults area={area} shops={shops} failed={failed} onRetry={load} onClear={() => setArea(null)} />
        <ComparePrices />
        <FollowOrder />
        <Handover />
        <Trust />
        <Testimonials />
        <ForShops />
        <Questions />

        <section className="bg-accent">
          <div className="mx-auto grid max-w-6xl items-end gap-10 px-4 pt-16 sm:pt-24 md:grid-cols-2">
            <div className="pb-4 md:pb-20">
              <h2 className="font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">
                Who is washing your clothes this week?
              </h2>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a href="#top">Find a shop</a>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/sign-up">List your shop</Link>
                </Button>
              </div>
            </div>
            <FoldedPile className="mx-auto w-full max-w-72 sm:max-w-96" />
          </div>
        </section>
      </main>

      <footer className="bg-foreground text-background">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-12 gap-y-8 px-4 py-12">
          <div className="max-w-xs">
            <p className="font-heading text-2xl font-bold">Washdeck</p>
            <p className="mt-2 text-border">Laundry shops near you, with their prices.</p>
          </div>
          <nav className="grid grid-cols-2 gap-x-12 gap-y-3" aria-label="Footer">
            {links.map(({ href, label }) => (
              <a key={href} href={href} className="underline-offset-4 hover:underline">
                {label}
              </a>
            ))}
            <Link to="/sign-in" className="underline-offset-4 hover:underline">
              Sign in
            </Link>
            <Link to="/sign-up" className="underline-offset-4 hover:underline">
              Sign up
            </Link>
          </nav>
          <p className="w-full text-sm text-border">
            Area search uses data ©{' '}
            <a className="underline" href="https://www.openstreetmap.org/copyright">
              OpenStreetMap
            </a>{' '}
            contributors.
          </p>
        </div>
      </footer>
    </>
  );
}
