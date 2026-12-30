import { Injectable } from '@nestjs/common';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { isValidCreditsPerEuro } from 'src/iam/platform-config/domain/credits-per-euro';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { PlatformConfigInvalidValueError } from 'src/iam/platform-config/application/platform-config.errors';
import { SetCreditsPerEuroCommand } from './set-credits-per-euro.command';

@Injectable()
export class SetCreditsPerEuroUseCase {
  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  async execute(command: SetCreditsPerEuroCommand): Promise<void> {
    if (!isValidCreditsPerEuro(command.creditsPerEuro)) {
      throw new PlatformConfigInvalidValueError(
        PlatformConfigKey.CREDITS_PER_EURO,
        'must be greater than 0',
      );
    }

    await this.configRepository.set(
      PlatformConfigKey.CREDITS_PER_EURO,
      command.creditsPerEuro.toString(),
    );
  }
}
