import { useMarketplaceControllerGetConfig } from '@/shared/api/endpoints';
import type { MarketplaceConfigResponseDto } from '@/shared/api/schemas';

export function useMarketplaceConfig(): MarketplaceConfigResponseDto {
  const { data } = useMarketplaceControllerGetConfig();

  return {
    enabled: data?.enabled ?? false,
    url: data?.url ?? null,
  };
}
