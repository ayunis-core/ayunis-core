import type { CreditRateResponseDto } from '@ayunis/api-client';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';

export function toCreditRateFormFields(
  creditRate: CreditRateResponseDto,
): CreditRateFormFields {
  return {
    name: creditRate.name,
    creditsPerEuro: String(creditRate.creditsPerEuro),
    isDefault: creditRate.isDefault,
  };
}
