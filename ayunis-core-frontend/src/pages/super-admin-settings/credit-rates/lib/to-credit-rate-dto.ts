import type {
  CreateCreditRateDto,
  CreditRateResponseDto,
  UpdateCreditRateDto,
} from '@ayunis/api-client';
import type { CreditRateFormFields } from '@/pages/super-admin-settings/credit-rates/model/types';

export function toCreditRateDto(
  fields: CreditRateFormFields,
): CreateCreditRateDto {
  return {
    name: fields.name,
    creditsPerEuro: Number(fields.creditsPerEuro),
    isDefault: fields.isDefault,
  };
}

// The mark is sent only when the box was changed, so saving a dialog opened
// before another super admin moved the default does not move it back.
export function toUpdateCreditRateDto(
  fields: CreditRateFormFields,
  creditRate: CreditRateResponseDto,
): UpdateCreditRateDto {
  const { isDefault, ...dto } = toCreditRateDto(fields);
  return isDefault === creditRate.isDefault ? dto : { ...dto, isDefault };
}
