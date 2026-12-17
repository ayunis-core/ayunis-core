import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformConfigRecord } from './infrastructure/persistence/postgres/schema/platform-config.record';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import { PlatformConfigRepository } from './infrastructure/persistence/postgres/platform-config.repository';
import { GetCreditsPerEuroUseCase } from './application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { SetCreditsPerEuroUseCase } from './application/use-cases/set-credits-per-euro/set-credits-per-euro.use-case';
import { GetFairUseLimitsUseCase } from './application/use-cases/get-fair-use-limits/get-fair-use-limits.use-case';
import { SetFairUseLimitUseCase } from './application/use-cases/set-fair-use-limit/set-fair-use-limit.use-case';
import { SetImageFairUseLimitUseCase } from './application/use-cases/set-image-fair-use-limit/set-image-fair-use-limit.use-case';
import { SetRecordingFairUseLimitUseCase } from './application/use-cases/set-recording-fair-use-limit/set-recording-fair-use-limit.use-case';
import { GetAppAlertUseCase } from './application/use-cases/get-app-alert/get-app-alert.use-case';
import { SetAppAlertUseCase } from './application/use-cases/set-app-alert/set-app-alert.use-case';
import { GetAcademyMinimumModuleSecondsUseCase } from './application/use-cases/get-academy-minimum-module-seconds/get-academy-minimum-module-seconds.use-case';
import { SetAcademyMinimumModuleSecondsUseCase } from './application/use-cases/set-academy-minimum-module-seconds/set-academy-minimum-module-seconds.use-case';
import { SuperAdminPlatformConfigController } from './presenters/http/super-admin-platform-config.controller';
import { AppAlertController } from './presenters/http/app-alert.controller';

import { GetOparlEmbeddingModelIdUseCase } from './application/use-cases/get-oparl-embedding-model-id/get-oparl-embedding-model-id.use-case';
import { SetOparlEmbeddingModelIdUseCase } from './application/use-cases/set-oparl-embedding-model-id/set-oparl-embedding-model-id.use-case';
import { GetAdventCalendarEnabledUseCase } from './application/use-cases/get-advent-calendar-enabled/get-advent-calendar-enabled.use-case';
import { SetAdventCalendarEnabledUseCase } from './application/use-cases/set-advent-calendar-enabled/set-advent-calendar-enabled.use-case';
import { GetConsumptionPricesUseCase } from './application/use-cases/get-consumption-prices/get-consumption-prices.use-case';
import { SetConsumptionPricesUseCase } from './application/use-cases/set-consumption-prices/set-consumption-prices.use-case';
import { GetFairUseWindowsUseCase } from './application/use-cases/get-fair-use-windows/get-fair-use-windows.use-case';
import { SetFairUseWindowsUseCase } from './application/use-cases/set-fair-use-windows/set-fair-use-windows.use-case';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PlatformConfigRecord]),
    FeatureFlagsModule,
  ],
  controllers: [SuperAdminPlatformConfigController, AppAlertController],
  providers: [
    {
      provide: PlatformConfigRepositoryPort,
      useClass: PlatformConfigRepository,
    },
    GetCreditsPerEuroUseCase,
    SetCreditsPerEuroUseCase,
    GetFairUseLimitsUseCase,
    SetFairUseLimitUseCase,
    SetImageFairUseLimitUseCase,
    SetRecordingFairUseLimitUseCase,
    GetAppAlertUseCase,
    SetAppAlertUseCase,
    GetAcademyMinimumModuleSecondsUseCase,
    SetAcademyMinimumModuleSecondsUseCase,
    GetOparlEmbeddingModelIdUseCase,
    SetOparlEmbeddingModelIdUseCase,
    GetAdventCalendarEnabledUseCase,
    SetAdventCalendarEnabledUseCase,
    GetConsumptionPricesUseCase,
    SetConsumptionPricesUseCase,
    GetFairUseWindowsUseCase,
    SetFairUseWindowsUseCase,
  ],
  exports: [
    GetCreditsPerEuroUseCase,
    GetFairUseLimitsUseCase,
    GetAppAlertUseCase,
    GetAcademyMinimumModuleSecondsUseCase,
    GetOparlEmbeddingModelIdUseCase,
    SetOparlEmbeddingModelIdUseCase,
    GetAdventCalendarEnabledUseCase,
    SetAdventCalendarEnabledUseCase,
    GetConsumptionPricesUseCase,
    GetFairUseWindowsUseCase,
  ],
})
export class PlatformConfigModule {}
