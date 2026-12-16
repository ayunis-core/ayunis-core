import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { UnexpectedPlatformConfigError } from 'src/iam/platform-config/application/platform-config.errors';
import {
  DEFAULT_FAIR_USE_WINDOWS,
  FAIR_USE_WINDOW_KEYS,
  type FairUseWindow,
  type FairUseWindows,
  isValidFairUseWindowValue,
} from 'src/iam/platform-config/domain/fair-use-windows';
import type { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';

/**
 * Reads the windows on every call, so a change applies to the next request.
 * An unset or invalid value falls back to its default, so a window is never
 * disabled by bad config.
 */
@Injectable()
export class GetFairUseWindowsUseCase {
  private readonly logger = new Logger(GetFairUseWindowsUseCase.name);

  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  @HandleUnexpectedErrors(UnexpectedPlatformConfigError)
  async execute(): Promise<FairUseWindows> {
    const [short, long] = await Promise.all([
      this.readWindow('short'),
      this.readWindow('long'),
    ]);
    return { short, long };
  }

  private async readWindow(
    window: keyof FairUseWindows,
  ): Promise<FairUseWindow> {
    const keys = FAIR_USE_WINDOW_KEYS[window];
    const defaults = DEFAULT_FAIR_USE_WINDOWS[window];
    const [lengthMs, amountEur] = await Promise.all([
      this.readValue(keys.lengthMs, defaults.lengthMs),
      this.readValue(keys.amountEur, defaults.amountEur),
    ]);
    return { lengthMs, amountEur };
  }

  private async readValue(
    key: PlatformConfigKey,
    defaultValue: number,
  ): Promise<number> {
    const config = await this.configRepository.get(key);
    if (!config) {
      return defaultValue;
    }

    // Number('') is 0 and parseFloat('1abc') is 1; neither may pass as set.
    const value = config.value.trim() === '' ? NaN : Number(config.value);
    if (!isValidFairUseWindowValue(value)) {
      this.logger.warn(
        { key, storedValue: config.value, defaultValue },
        'Invalid fair-use window value; using the default',
      );
      return defaultValue;
    }
    return value;
  }
}
