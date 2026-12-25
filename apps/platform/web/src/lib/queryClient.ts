import { QueryClient } from '@tanstack/react-query';
import { isRetryableError } from '@/lib/api';

/** One client for the app, in its own module so route loaders can start
 *  requests before any component mounts. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
      // 401/403/404/409 are decisions, not blips - retrying them just
      // multiplies load (and an expired session already redirects to /login).
      retry: (count, error) => count < 2 && isRetryableError(error),
    },
  },
});
