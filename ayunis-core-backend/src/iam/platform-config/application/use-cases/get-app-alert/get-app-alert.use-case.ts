import { Injectable } from '@nestjs/common';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { AppAlert } from 'src/iam/platform-config/domain/app-alert';

@Injectable()
export class GetAppAlertUseCase {
  constructor(
    private readonly configRepository: PlatformConfigRepositoryPort,
  ) {}

  async execute(): Promise<AppAlert> {
    const [enabledConfig, messageConfig] = await Promise.all([
      this.configRepository.get(PlatformConfigKey.APP_ALERT_ENABLED),
      this.configRepository.get(PlatformConfigKey.APP_ALERT_MESSAGE),
    ]);

    return {
      enabled: enabledConfig?.value === 'true',
      message: messageConfig?.value ?? '',
    };
  }
}
