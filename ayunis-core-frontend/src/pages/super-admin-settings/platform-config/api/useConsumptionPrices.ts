import { useSuperAdminPlatformConfigControllerGetConsumptionPrices } from '@ayunis/api-client';

export default function useConsumptionPrices() {
  const { data, isLoading, isError } =
    useSuperAdminPlatformConfigControllerGetConsumptionPrices();

  return { prices: data, isLoading, isError };
}
