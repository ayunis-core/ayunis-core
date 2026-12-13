import { Injectable } from '@nestjs/common';
import { UUID } from 'crypto';
import { GetProviderUsageUseCase } from 'src/domain/usage/application/use-cases/get-provider-usage/get-provider-usage.use-case';
import { GetModelDistributionUseCase } from 'src/domain/usage/application/use-cases/get-model-distribution/get-model-distribution.use-case';
import { GetUserUsageUseCase } from 'src/domain/usage/application/use-cases/get-user-usage/get-user-usage.use-case';
import { GetUsageStatsUseCase } from 'src/domain/usage/application/use-cases/get-usage-stats/get-usage-stats.use-case';
import { GetCreditUsageUseCase } from 'src/domain/usage/application/use-cases/get-credit-usage/get-credit-usage.use-case';
import { GetCategoryUsageUseCase } from 'src/domain/usage/application/use-cases/get-category-usage/get-category-usage.use-case';
import { GetCreditUsageQuery } from 'src/domain/usage/application/use-cases/get-credit-usage/get-credit-usage.query';
import { GetProviderUsageQuery } from 'src/domain/usage/application/use-cases/get-provider-usage/get-provider-usage.query';
import { GetModelDistributionQuery } from 'src/domain/usage/application/use-cases/get-model-distribution/get-model-distribution.query';
import { GetUserUsageQuery } from 'src/domain/usage/application/use-cases/get-user-usage/get-user-usage.query';
import { GetUsageStatsQuery } from 'src/domain/usage/application/use-cases/get-usage-stats/get-usage-stats.query';
import { GetCategoryUsageQuery } from 'src/domain/usage/application/use-cases/get-category-usage/get-category-usage.query';
import { UsageStats } from 'src/domain/usage/domain/usage-stats.entity';
import { ProviderUsage } from 'src/domain/usage/domain/provider-usage.entity';
import { ModelDistribution } from 'src/domain/usage/domain/model-distribution.entity';
import type { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
import type { UserUsageResult } from 'src/domain/usage/application/models/user-usage-result.model';
import type { CreditUsage } from 'src/domain/usage/domain/credit-usage';

@Injectable()
export class UsageUseCasesFacade {
  constructor(
    private readonly getProviderUsageUseCase: GetProviderUsageUseCase,
    private readonly getModelDistributionUseCase: GetModelDistributionUseCase,
    private readonly getUserUsageUseCase: GetUserUsageUseCase,
    private readonly getUsageStatsUseCase: GetUsageStatsUseCase,
    private readonly getCreditUsageUseCase: GetCreditUsageUseCase,
    private readonly getCategoryUsageUseCase: GetCategoryUsageUseCase,
  ) {}

  getProviderUsage(query: GetProviderUsageQuery): Promise<ProviderUsage[]> {
    return this.getProviderUsageUseCase.execute(query);
  }

  getModelDistribution(
    query: GetModelDistributionQuery,
  ): Promise<ModelDistribution[]> {
    return this.getModelDistributionUseCase.execute(query);
  }

  getUserUsage(query: GetUserUsageQuery): Promise<UserUsageResult> {
    return this.getUserUsageUseCase.execute(query);
  }

  getUsageStats(query: GetUsageStatsQuery): Promise<UsageStats> {
    return this.getUsageStatsUseCase.execute(query);
  }

  getCategoryUsage(query: GetCategoryUsageQuery): Promise<CategoryUsage[]> {
    return this.getCategoryUsageUseCase.execute(query);
  }

  getCreditUsage(orgId: UUID): Promise<CreditUsage> {
    return this.getCreditUsageUseCase.execute(new GetCreditUsageQuery(orgId));
  }
}
