import { Module } from '@nestjs/common';
import { FeatureFlagSettingsRepository } from './application/ports/feature-flag-settings.repository';
import { RequestScopedFeatureFlagSettingsService } from './application/services/request-scoped-feature-flag-settings.service';
import { GetFeatureTogglesUseCase } from './application/use-cases/get-feature-toggles/get-feature-toggles.use-case';
import { GetServerAllowedFeaturesUseCase } from './application/use-cases/get-server-allowed-features/get-server-allowed-features.use-case';
import { ResolveFeatureFlagsUseCase } from './application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { ServerAllowsFeatureUseCase } from './application/use-cases/server-allows-feature/server-allows-feature.use-case';
import { PostgresFeatureFlagSettingsRepository } from './infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';

@Module({
  providers: [
    {
      provide: FeatureFlagSettingsRepository,
      useClass: PostgresFeatureFlagSettingsRepository,
    },
    RequestScopedFeatureFlagSettingsService,
    ResolveFeatureFlagsUseCase,
    ServerAllowsFeatureUseCase,
    GetServerAllowedFeaturesUseCase,
    GetFeatureTogglesUseCase,
  ],
  // FeatureGuard is instantiated by each gated controller's module from
  // these exports.
  exports: [
    ResolveFeatureFlagsUseCase,
    ServerAllowsFeatureUseCase,
    GetServerAllowedFeaturesUseCase,
    GetFeatureTogglesUseCase,
  ],
})
export class FeatureFlagsModule {}
