import { QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { RouterErrorFallback } from '@/shared/ui/error-boundary/RouterErrorFallback';
import { shouldRetryQuery } from '@/shared/api/client';
import { routeTree } from '@/app/routeTree.gen';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        retry: shouldRetryQuery,
      },
      mutations: {
        retry: 1,
      },
    },
  });
}

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient, user: null },
    defaultPreload: 'intent',
    scrollRestoration: true,
    defaultStructuralSharing: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouterErrorFallback,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
