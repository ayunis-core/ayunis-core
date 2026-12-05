import { createFileRoute, redirect } from '@tanstack/react-router';
import { MarketplacePage } from '@/pages/marketplace';
import {
  getMarketplaceControllerGetConfigQueryKey,
  marketplaceControllerGetConfig,
} from '@ayunis/api-client/endpoints';

export const Route = createFileRoute('/_authenticated/marketplace')({
  component: MarketplacePage,
  loader: async ({ context: { queryClient } }) => {
    const config = await queryClient.query({
      queryKey: getMarketplaceControllerGetConfigQueryKey(),
      queryFn: () => marketplaceControllerGetConfig(),
    });
    if (!config.enabled || !config.url) {
      throw redirect({ to: '/chat' });
    }
  },
});
