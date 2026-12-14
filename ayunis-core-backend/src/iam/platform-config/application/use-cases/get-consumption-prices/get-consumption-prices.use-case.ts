import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import {
  PlatformConfigInvalidValueError,
  UnexpectedPlatformConfigError,
} from 'src/iam/platform-config/application/platform-config.errors';
import {
  CONSUMPTION_PRICE_KEYS,
  type ConsumptionPrices,
  isValidConsumptionPrice,
} from 'src/iam/platform-config/domain/consumption-prices';
import type { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';

/** Reads the current prices on every call, so a change applies immediately. */
@Injectable()
export class GetConsumptionPricesUseCase {
  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  @HandleUnexpectedErrors(UnexpectedPlatformConfigError)
  async execute(): Promise<ConsumptionPrices> {
    const [transcriptionEurPerMinute, ocrEurPerPage] = await Promise.all([
      this.readPrice(CONSUMPTION_PRICE_KEYS.transcriptionEurPerMinute),
      this.readPrice(CONSUMPTION_PRICE_KEYS.ocrEurPerPage),
    ]);
    return { transcriptionEurPerMinute, ocrEurPerPage };
  }

  private async readPrice(key: PlatformConfigKey): Promise<number | null> {
    const config = await this.configRepository.get(key);
    if (!config) {
      return null;
    }

    // Number('') is 0, which would turn a blank value into a free price.
    const price = config.value.trim() === '' ? NaN : Number(config.value);
    if (!isValidConsumptionPrice(price)) {
      throw new PlatformConfigInvalidValueError(
        key,
        'stored value is not a non-negative number',
      );
    }
    return price;
  }
}
