import type { MarketplaceConfigResponseDto } from '@/shared/api/schemas';

export function marketplaceIntegrationsUrl({
  enabled,
  url,
}: MarketplaceConfigResponseDto): string | null {
  return enabled && url ? `${url.replace(/\/$/, '')}/integrations` : null;
}
