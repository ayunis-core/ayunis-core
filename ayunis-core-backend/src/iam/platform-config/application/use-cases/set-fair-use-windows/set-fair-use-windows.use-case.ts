import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import {
  PlatformConfigInvalidValueError,
  UnexpectedPlatformConfigError,
} from 'src/iam/platform-config/application/platform-config.errors';
import {
  FAIR_USE_WINDOW_KEYS,
  isValidFairUseWindowValue,
} from 'src/iam/platform-config/domain/fair-use-windows';
import type { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { SetFairUseWindowsCommand } from './set-fair-use-windows.command';

/** Replaces both windows at once. */
@Injectable()
export class SetFairUseWindowsUseCase {
  private readonly logger = new Logger(SetFairUseWindowsUseCase.name);

  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  @HandleUnexpectedErrors(UnexpectedPlatformConfigError)
  async execute(command: SetFairUseWindowsCommand): Promise<void> {
    this.logger.log({ ...command.windows }, 'Setting fair-use windows');

    const entries = new Map<PlatformConfigKey, string | null>();
    for (const window of ['short', 'long'] as const) {
      for (const field of ['lengthMs', 'amountEur'] as const) {
        const key = FAIR_USE_WINDOW_KEYS[window][field];
        const value = command.windows[window][field];
        if (!isValidFairUseWindowValue(value)) {
          throw new PlatformConfigInvalidValueError(
            key,
            'must be a number above 0',
          );
        }
        entries.set(key, String(value));
      }
    }

    await this.configRepository.setMany(entries);
  }
}
