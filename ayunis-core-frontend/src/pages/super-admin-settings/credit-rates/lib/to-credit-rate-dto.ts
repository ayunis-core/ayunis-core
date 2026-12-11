import type { CreateCreditRateDto } from '@ayunis/api-client';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';

export function toCreditRateDto(
  fields: CreditRateFormFields,
): CreateCreditRateDto {
  return {
    name: fields.name,
    creditsPerEuro: Number(fields.creditsPerEuro),
  };
}
