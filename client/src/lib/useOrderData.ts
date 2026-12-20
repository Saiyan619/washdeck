import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from './api';
import { useOrdersVersion } from './realtime';

// Loads order data and keeps it current. The old data stays on screen during a reload.
export function useOrderData<T>(path: string) {
  const api = useApi();
  const version = useOrdersVersion();
  // Null while loading for the first time.
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    // Reloads can overlap. Only the newest one counts, so an old answer can't undo a newer one.
    const request = ++latestRequest.current;
    try {
      const loaded = await api<T>(path);
      if (request !== latestRequest.current) return;
      setData(loaded);
      setError(null);
    } catch (err) {
      if (request === latestRequest.current) setError(err);
    }
  }, [api, path]);

  useEffect(() => {
    setData(null);
    setError(null);
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload, version]);

  return { data, error, reload };
}
