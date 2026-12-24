import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { ChatRuntimeProvider } from '@ayunis/chat/engine';
import { Notices } from '@ayunis/chat/ui';
import RootLayout from '@/layouts/root-layout';
import { ErrorBoundary } from '@/shared/ui/error-boundary';
import { StartupPending } from '@/shared/ui/startup-pending/StartupPending';
import type { AppRouter } from '@/app/app-router';
import { chatRuntime } from '@/features/thread-run';

export function App({
  router,
  queryClient,
}: Readonly<{
  router: AppRouter;
  queryClient: QueryClient;
}>) {
  return (
    <ErrorBoundary>
      <RootLayout>
        <QueryClientProvider client={queryClient}>
          <ChatRuntimeProvider runtime={chatRuntime}>
            <Notices.Outlet />
            <RouterProvider router={router} />
          </ChatRuntimeProvider>
          <StartupPending router={router} />
        </QueryClientProvider>
      </RootLayout>
    </ErrorBoundary>
  );
}
