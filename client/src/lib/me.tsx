import { useAuth, useUser } from '@clerk/react';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Message } from '@/components/Message';
import { Button } from '@/components/ui/button';
import { apiRequest } from './api';

export type Role = 'customer' | 'shop_owner';

type Me = { id: string; role: Role | null; name: string | null; phone: string | null };

type Details = { name: string; phone: string };

type MeContextValue = {
  me: Me;
  chooseRole: (role: Role) => Promise<void>;
  saveDetails: (details: Details) => Promise<void>;
};

const MeContext = createContext<MeContextValue | null>(null);

// Loads the signed-in user from our API. Only render this for signed-in users.
export function MeProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setMe(await apiRequest<Me>('/me', { token: await getToken() }));
    } catch {
      setFailed(true);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function chooseRole(role: Role) {
    const updated = await apiRequest<Me>('/me/role', {
      token: await getToken(),
      method: 'POST',
      body: { role },
    });
    // Refreshes the Clerk session and user. The role is already saved, so a failure here is harmless.
    await user?.reload().catch(() => {});
    setMe(updated);
  }

  async function saveDetails(details: Details) {
    setMe(await apiRequest<Me>('/me', { token: await getToken(), method: 'PATCH', body: details }));
  }

  if (failed) {
    return (
      <Message text="We couldn't load your account.">
        <Button variant="outline" onClick={load}>
          Try again
        </Button>
      </Message>
    );
  }
  if (!me) return <Message text="Loading…" />;

  return <MeContext value={{ me, chooseRole, saveDetails }}>{children}</MeContext>;
}

export function useMe() {
  const value = useContext(MeContext);
  if (!value) throw new Error('useMe must be used inside MeProvider');
  return value;
}
