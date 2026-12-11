import {
  useSuperAdminCreditRatesControllerFindAll,
  useSuperAdminOrgCreditRateControllerGet,
} from '@ayunis/api-client';

export function useSuperAdminOrgCreditRate(orgId: string) {
  const orgCreditRate = useSuperAdminOrgCreditRateControllerGet(orgId);
  const creditRates = useSuperAdminCreditRatesControllerFindAll();

  return {
    creditRate: orgCreditRate.data?.creditRate ?? null,
    creditRates: creditRates.data ?? [],
    isLoading: orgCreditRate.isLoading || creditRates.isLoading,
    isError: orgCreditRate.isError || creditRates.isError,
  };
}
