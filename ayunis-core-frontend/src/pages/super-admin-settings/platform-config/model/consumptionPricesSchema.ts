import { z } from 'zod';
import type { TFunction } from 'i18next';
import { isValidPriceInput } from '@/pages/super-admin-settings/platform-config/lib/consumption-price-input';

export function createConsumptionPricesSchema(t: TFunction) {
  const price = z.string().refine(isValidPriceInput, {
    message: t('consumptionPrices.validation.invalid'),
  });
  return z.object({
    transcriptionEurPerMinute: price,
    ocrEurPerPage: price,
  });
}
