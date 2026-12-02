import { Outlet, createRootRouteWithContext } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { Toaster } from '@ayunis/ui/components/sonner';
import type { MeResponseDto } from '@ayunis/api-client/schemas';
import {
  ConfirmationProvider,
  ConfirmationModal,
} from '@/widgets/confirmation-modal';
import { applyStoredAppTheme, applyStoredTheme } from '@/features/theme';

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  user: MeResponseDto | null;
}>()({
  beforeLoad: () => {
    applyStoredTheme();
    applyStoredAppTheme();
  },
  component: () => (
    <>
      <ConfirmationProvider>
        <Outlet />
        <ConfirmationModal />
        <Toaster />
      </ConfirmationProvider>
    </>
  ),
});
