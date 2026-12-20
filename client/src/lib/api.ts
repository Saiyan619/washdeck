import { useAuth } from '@clerk/react';
import { useCallback } from 'react';

const API_URL = import.meta.env.VITE_API_URL;
const TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type RequestOptions = {
  token: string | null;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = body?.error?.details?.[0]?.message;
    throw new ApiError(res.status, detail ?? body?.error?.message ?? `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// apiRequest with the signed-in user's token filled in.
export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async <T,>(path: string, options: Omit<RequestOptions, 'token'> = {}) =>
      apiRequest<T>(path, { ...options, token: await getToken() }),
    [getToken],
  );
}

export function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : "We couldn't reach the server. Please try again.";
}
