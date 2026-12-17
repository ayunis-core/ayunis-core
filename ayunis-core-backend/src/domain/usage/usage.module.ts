import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { GetUsageConfigUseCase } from 'src/domain/usage/application/use-cases/get-usage-config/get-usage-config.use-case';
import { Module } from '@nestjs/common';
import { CollectUsageAsyncService } from './application/services/collect-usage-async.service';
import { CollectUsageUseCase } from './application/use-cases/collect-usage/collect-usage.use-case';
import { CollectCriticalUsageUseCase } from './application/use-cases/collect-critical-usage/collect-critical-usage.use-case';
import { AnonymiseOrgUsageUseCase } from 'src/domain/usage/application/use-cases/anonymise-org-usage/anonymise-org-usage.use-case';
import { UsageOrgDeletionRequestedListener } from 'src/domain/usage/application/listeners/org-deletion-requested.listener';
import { GetProviderUsageUseCase } from './application/use-cases/get-provider-usage/get-provider-usage.use-case';
import { GetModelDistributionUseCase } from './application/use-cases/get-model-distribution/get-model-distribution.use-case';
import { GetUserUsageUseCase } from './application/use-cases/get-user-usage/get-user-usage.use-case';
import { GetUsageStatsUseCase } from './application/use-cases/get-usage-stats/get-usage-stats.use-case';
import { GetMonthlyCreditUsageUseCase } from './application/use-cases/get-monthly-credit-usage/get-monthly-credit-usage.use-case';
import { GetCreditsConsumedUseCase } from './application/use-cases/get-credits-consumed/get-credits-consumed.use-case';
import { GetUserCostInWindowsUseCase } from './application/use-cases/get-user-cost-in-windows/get-user-cost-in-windows.use-case';
import { GetMonthlyCreditUsageForUserUseCase } from './application/use-cases/get-monthly-credit-usage-for-user/get-monthly-credit-usage-for-user.use-case';
import { GetMonthlyCreditUsageForUsersUseCase } from './application/use-cases/get-monthly-credit-usage-for-users/get-monthly-credit-usage-for-users.use-case';
import { GetMonthlyCreditUsageForApiKeyUseCase } from './application/use-cases/get-monthly-credit-usage-for-api-key/get-monthly-credit-usage-for-api-key.use-case';
import { GetMonthlyCreditUsageForApiKeysUseCase } from './application/use-cases/get-monthly-credit-usage-for-api-keys/get-monthly-credit-usage-for-api-keys.use-case';
import { GetMonthlyCreditUsageForTeamsUseCase } from './application/use-cases/get-monthly-credit-usage-for-teams/get-monthly-credit-usage-for-teams.use-case';
import { GetCreditUsageUseCase } from './application/use-cases/get-credit-usage/get-credit-usage.use-case';
import { GetApiKeyUsageUseCase } from './application/use-cases/get-api-key-usage/get-api-key-usage.use-case';
import { GetCategoryUsageUseCase } from './application/use-cases/get-category-usage/get-category-usage.use-case';
import { UsageController } from './presenters/http/usage.controller';
import { ApiKeyUsageController } from './presenters/http/api-key-usage.controller';
import { SuperAdminUsageController } from './presenters/http/super-admin-usage.controller';
import { SuperAdminUsageDataController } from './presenters/http/super-admin-usage-data.controller';
import { LocalUsageRepositoryModule } from './infrastructure/persistence/local-usage/local-usage-repository.module';
import { UsageStatsResponseDtoMapper } from './presenters/http/mappers/usage-stats-response-dto.mapper';
import { ProviderUsageResponseDtoMapper } from './presenters/http/mappers/provider-usage-response-dto.mapper';
import { ProviderUsageChartResponseDtoMapper } from './presenters/http/mappers/provider-usage-chart-response-dto.mapper';
import { ModelDistributionResponseDtoMapper } from './presenters/http/mappers/model-distribution-response-dto.mapper';
import { UserUsageResponseDtoMapper } from './presenters/http/mappers/user-usage-response-dto.mapper';
import { ApiKeyUsageResponseDtoMapper } from './presenters/http/mappers/api-key-usage-response-dto.mapper';
import { CategoryUsageResponseDtoMapper } from './presenters/http/mappers/category-usage-response-dto.mapper';
import { UsageResponseMapper } from './presenters/http/mappers/usage-response.mapper';
import { UsageUseCasesFacade } from 'src/domain/usage/presenters/http/facades/usage-use-cases.facade';
import { CreditRatesModule } from 'src/iam/credit-rates/credit-rates.module';
import { SubscriptionsModule } from 'src/iam/subscriptions/subscriptions.module';
import { TeamsModule } from 'src/iam/teams/teams.module';
import { MonthlyCreditsReconciliationTask } from 'src/domain/usage/infrastructure/tasks/monthly-credits-reconciliation.task';
import { CreditReconciliationLock } from 'src/domain/usage/application/ports/credit-reconciliation-lock.port';
import { PostgresCreditReconciliationLock } from 'src/domain/usage/infrastructure/adapters/locking/postgres-credit-reconciliation-lock';

@Module({
  imports: [
    LocalUsageRepositoryModule,
    CreditRatesModule,
    OrgsModule,
    SubscriptionsModule,
    TeamsModule,
  ],
  controllers: [
    UsageController,
    ApiKeyUsageController,
    SuperAdminUsageController,
    SuperAdminUsageDataController,
  ],
  providers: [
    // Services
    CollectUsageAsyncService,
    MonthlyCreditsReconciliationTask,
    UsageOrgDeletionRequestedListener,
    {
      provide: CreditReconciliationLock,
      useClass: PostgresCreditReconciliationLock,
    },
    // Use Cases
    CollectUsageUseCase,
    CollectCriticalUsageUseCase,
    AnonymiseOrgUsageUseCase,
    GetProviderUsageUseCase,
    GetModelDistributionUseCase,
    GetUserUsageUseCase,
    GetUsageConfigUseCase,
    GetUsageStatsUseCase,
    GetMonthlyCreditUsageUseCase,
    GetCreditsConsumedUseCase,
    GetUserCostInWindowsUseCase,
    GetMonthlyCreditUsageForUserUseCase,
    GetMonthlyCreditUsageForUsersUseCase,
    GetMonthlyCreditUsageForApiKeyUseCase,
    GetMonthlyCreditUsageForApiKeysUseCase,
    GetMonthlyCreditUsageForTeamsUseCase,
    GetCreditUsageUseCase,
    GetApiKeyUsageUseCase,
    GetCategoryUsageUseCase,

    // Mappers
    UsageStatsResponseDtoMapper,
    ProviderUsageResponseDtoMapper,
    ProviderUsageChartResponseDtoMapper,
    ModelDistributionResponseDtoMapper,
    UserUsageResponseDtoMapper,
    ApiKeyUsageResponseDtoMapper,
    CategoryUsageResponseDtoMapper,
    UsageResponseMapper,
    UsageUseCasesFacade,
  ],
  exports: [
    CollectUsageUseCase,
    CollectCriticalUsageUseCase,
    GetProviderUsageUseCase,
    GetModelDistributionUseCase,
    GetUserUsageUseCase,
    GetUsageConfigUseCase,
    GetUsageStatsUseCase,
    GetMonthlyCreditUsageUseCase,
    GetCreditsConsumedUseCase,
    GetUserCostInWindowsUseCase,
    GetMonthlyCreditUsageForUserUseCase,
    GetMonthlyCreditUsageForUsersUseCase,
    GetMonthlyCreditUsageForApiKeyUseCase,
    GetMonthlyCreditUsageForApiKeysUseCase,
    GetMonthlyCreditUsageForTeamsUseCase,
    GetCreditUsageUseCase,
  ],
})
export class UsageModule {}
