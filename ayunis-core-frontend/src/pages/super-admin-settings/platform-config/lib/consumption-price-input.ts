import type { ConsumptionPricesDto } from '@ayunis/api-client/schemas';
import type { ConsumptionPricesFormValues } from '@/pages/super-admin-settings/platform-config/model/types';

// An empty field means no price; it must never become 0, which is a price.
export function isValidPriceInput(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed === '') return true;
  const price = Number(trimmed);
  return Number.isFinite(price) && price >= 0;
}

function fromPriceInput(input: string): number | null {
  const trimmed = input.trim();
  return trimmed === '' ? null : Number(trimmed);
}

function toPriceInput(price: number | null): string {
  return price === null ? '' : String(price);
}

export function toConsumptionPricesFormValues(
  prices: ConsumptionPricesDto,
): ConsumptionPricesFormValues {
  return {
    transcriptionEurPerMinute: toPriceInput(prices.transcriptionEurPerMinute),
    ocrEurPerPage: toPriceInput(prices.ocrEurPerPage),
  };
}

export function toConsumptionPricesDto(
  values: ConsumptionPricesFormValues,
): ConsumptionPricesDto {
  return {
    transcriptionEurPerMinute: fromPriceInput(values.transcriptionEurPerMinute),
    ocrEurPerPage: fromPriceInput(values.ocrEurPerPage),
  };
}
