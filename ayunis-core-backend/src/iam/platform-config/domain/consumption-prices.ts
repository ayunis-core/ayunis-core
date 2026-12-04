import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';

/**
 * EUR prices of consumption that is not priced by the model catalog.
 * `null` means no price: the consumption is not charged. `0` is a price
 * (free) and is charged as 0.
 */
export interface ConsumptionPrices {
  transcriptionEurPerMinute: number | null;
  ocrEurPerPage: number | null;
}

export const CONSUMPTION_PRICE_KEYS = {
  transcriptionEurPerMinute: PlatformConfigKey.TRANSCRIPTION_EUR_PER_MINUTE,
  ocrEurPerPage: PlatformConfigKey.OCR_EUR_PER_PAGE,
} as const satisfies Record<keyof ConsumptionPrices, PlatformConfigKey>;

export function isValidConsumptionPrice(price: number): boolean {
  return Number.isFinite(price) && price >= 0;
}
