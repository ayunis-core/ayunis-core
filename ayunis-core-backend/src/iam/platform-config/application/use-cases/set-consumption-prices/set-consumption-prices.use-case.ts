import { Injectable, Logger } from '@nestjs/common';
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
import { SetConsumptionPricesCommand } from './set-consumption-prices.command';

/** Replaces all prices at once; a `null` price removes it. */
@Injectable()
export class SetConsumptionPricesUseCase {
  private readonly logger = new Logger(SetConsumptionPricesUseCase.name);

  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  @HandleUnexpectedErrors(UnexpectedPlatformConfigError)
  async execute(command: SetConsumptionPricesCommand): Promise<void> {
    this.logger.log({ ...command.prices }, 'Setting consumption prices');

    const entries = new Map<PlatformConfigKey, string | null>();
    for (const field of Object.keys(
      CONSUMPTION_PRICE_KEYS,
    ) as (keyof ConsumptionPrices)[]) {
      const key = CONSUMPTION_PRICE_KEYS[field];
      const price = command.prices[field];
      if (price !== null && !isValidConsumptionPrice(price)) {
        throw new PlatformConfigInvalidValueError(
          key,
          'must be a non-negative number',
        );
      }
      entries.set(key, price === null ? null : String(price));
    }

    await this.configRepository.setMany(entries);
  }
}
