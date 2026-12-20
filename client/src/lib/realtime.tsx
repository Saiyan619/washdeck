import { useAuth } from '@clerk/react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { playChime } from './chime';

const RETRY_MS = 5_000;
const POLL_MS = 15_000;

// A number that goes up whenever orders may have changed. Pages reload their data when it does.
const OrdersVersionContext = createContext(0);

export const useOrdersVersion = () => useContext(OrdersVersionContext);

// Listens for order events. They only say that something changed: the data comes from the API.
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [version, setVersion] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const refresh = () => setVersion((previous) => previous + 1);
    let retry: ReturnType<typeof setTimeout> | undefined;

    const socket = io(import.meta.env.VITE_API_URL, {
      // Runs on every attempt, so a reconnection never uses an expired token.
      auth: (send) => {
        getToken()
          .catch(() => null)
          .then((token) => send({ token }));
      },
    });

    socket.on('connect', () => {
      setConnected(true);
      // Catches up on anything missed while disconnected.
      refresh();
    });
    // Socket.IO retries lost connections itself, but not ones the server refused or ended.
    const retryIfStopped = () => {
      if (!socket.active) retry = setTimeout(() => socket.connect(), RETRY_MS);
    };
    socket.on('connect_error', retryIfStopped);
    socket.on('disconnect', () => {
      setConnected(false);
      retryIfStopped();
    });

    socket.on('order:status', refresh);
    // Only shops receive this.
    socket.on('order:new', ({ id }: { id: string }) => {
      refresh();
      playChime();
      toast('New order request', {
        id,
        duration: 10_000,
        action: { label: 'View', onClick: () => navigate(`/shop/orders/${id}`) },
      });
    });

    return () => {
      socket.off();
      clearTimeout(retry);
      socket.disconnect();
    };
  }, [getToken, navigate]);

  useEffect(() => {
    if (connected) return;
    const poll = setInterval(() => setVersion((previous) => previous + 1), POLL_MS);
    return () => clearInterval(poll);
  }, [connected]);

  return <OrdersVersionContext value={version}>{children}</OrdersVersionContext>;
}
