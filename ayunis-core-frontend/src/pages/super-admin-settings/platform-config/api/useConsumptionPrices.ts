import { useSuperAdminPlatformConfigControllerGetConsumptionPrices } from '@/shared/api';

export default function useConsumptionPrices() {
  const { data, isLoading, isError } =
    useSuperAdminPlatformConfigControllerGetConsumptionPrices();

  return { prices: data, isLoading, isError };
}
