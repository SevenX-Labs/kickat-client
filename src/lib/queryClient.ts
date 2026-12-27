import { QueryClient, isServer } from '@tanstack/react-query';

const MINUTE = 60 * 1000;

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * MINUTE,
        gcTime: 30 * MINUTE,
        refetchOnWindowFocus: false,
        // Asking again does not help when the server has refused (404, 429, ...)
        retry: (failureCount, error) => failureCount < 1 && !isClientError(error),
      },
    },
  });
}

export function isClientError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status !== undefined && status >= 400 && status < 500;
}

let browserClient: QueryClient | undefined;

/** One cache per browser session, but a separate one for every request on the server. */
export function getQueryClient(): QueryClient {
  if (isServer) return createQueryClient();
  browserClient ??= createQueryClient();
  return browserClient;
}
