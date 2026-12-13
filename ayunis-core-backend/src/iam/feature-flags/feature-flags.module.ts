import { Module } from '@nestjs/common';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { ServerConfigLockService } from './application/services/server-config-lock.service';
import { RequestScopedFeatureFlagSettingsService } from './application/services/request-scoped-feature-flag-settings.service';
import { GetFeatureTogglesUseCase } from './application/use-cases/get-feature-toggles/get-feature-toggles.use-case';
import { GetOrgFeatureFlagsUseCase } from './application/use-cases/get-org-feature-flags/get-org-feature-flags.use-case';
import { GetPlatformFeatureFlagsUseCase } from './application/use-cases/get-platform-feature-flags/get-platform-feature-flags.use-case';
import { GetServerAllowedFeaturesUseCase } from './application/use-cases/get-server-allowed-features/get-server-allowed-features.use-case';
import { ResolveFeatureFlagsUseCase } from './application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { ServerAllowsFeatureUseCase } from './application/use-cases/server-allows-feature/server-allows-feature.use-case';
import { SetOrgFeatureFlagUseCase } from './application/use-cases/set-org-feature-flag/set-org-feature-flag.use-case';
import { SetPlatformFeatureFlagUseCase } from './application/use-cases/set-platform-feature-flag/set-platform-feature-flag.use-case';
import { PostgresFeatureFlagSettingsRepository } from './infrastructure/persistence/postgres/postgres-feature-flag-settings.repository';
import { SuperAdminFeatureFlagsController } from './presenters/http/super-admin-feature-flags.controller';
import { SuperAdminOrgFeatureFlagsController } from './presenters/http/super-admin-org-feature-flags.controller';

@Module({
  controllers: [
    SuperAdminFeatureFlagsController,
    SuperAdminOrgFeatureFlagsController,
  ],
  providers: [
    {
      provide: FeatureFlagSettingsRepository,
      useClass: PostgresFeatureFlagSettingsRepository,
    },
    RequestScopedFeatureFlagSettingsService,
    ServerConfigLockService,
    ResolveFeatureFlagsUseCase,
    ServerAllowsFeatureUseCase,
    GetServerAllowedFeaturesUseCase,
    GetFeatureTogglesUseCase,
    GetPlatformFeatureFlagsUseCase,
    SetPlatformFeatureFlagUseCase,
    GetOrgFeatureFlagsUseCase,
    SetOrgFeatureFlagUseCase,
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
