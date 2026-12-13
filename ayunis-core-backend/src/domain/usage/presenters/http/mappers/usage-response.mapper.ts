import { Injectable } from '@nestjs/common';
import { UsageStatsResponseDtoMapper } from './usage-stats-response-dto.mapper';
import { ProviderUsageResponseDtoMapper } from './provider-usage-response-dto.mapper';
import { ProviderUsageChartResponseDtoMapper } from './provider-usage-chart-response-dto.mapper';
import { ModelDistributionResponseDtoMapper } from './model-distribution-response-dto.mapper';
import { UserUsageResponseDtoMapper } from './user-usage-response-dto.mapper';
import { UsageStats } from 'src/domain/usage/domain/usage-stats.entity';
import { ProviderUsage } from 'src/domain/usage/domain/provider-usage.entity';
import { ModelDistribution } from 'src/domain/usage/domain/model-distribution.entity';
import type { UserUsageResult } from 'src/domain/usage/application/models/user-usage-result.model';
import { UsageStatsResponseDto } from 'src/domain/usage/presenters/http/dtos/usage-stats-response.dto';
import { ProviderUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/provider-usage-response.dto';
import { ProviderUsageChartResponseDto } from 'src/domain/usage/presenters/http/dtos/provider-usage-chart-response.dto';
import { ModelDistributionResponseDto } from 'src/domain/usage/presenters/http/dtos/model-distribution-response.dto';
import { UserUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/user-usage-response.dto';

@Injectable()
export class UsageResponseMapper {
  constructor(
    private readonly usageStatsMapper: UsageStatsResponseDtoMapper,
    private readonly providerUsageMapper: ProviderUsageResponseDtoMapper,
    private readonly providerUsageChartMapper: ProviderUsageChartResponseDtoMapper,
    private readonly modelDistributionMapper: ModelDistributionResponseDtoMapper,
    private readonly userUsageMapper: UserUsageResponseDtoMapper,
  ) {}

  toUsageStatsDto(stats: UsageStats): UsageStatsResponseDto {
    return this.usageStatsMapper.toDto(stats);
  }

  toProviderUsageDto(providerUsage: ProviderUsage[]): ProviderUsageResponseDto {
    return this.providerUsageMapper.toDto(providerUsage);
  }

  toProviderUsageChartDto(
    providerUsage: ProviderUsage[],
  ): ProviderUsageChartResponseDto {
    return this.providerUsageChartMapper.toDto(providerUsage);
  }

  toModelDistributionDto(
    modelDistribution: ModelDistribution[],
  ): ModelDistributionResponseDto {
    return this.modelDistributionMapper.toDto(modelDistribution);
  }

  toUserUsageDto(result: UserUsageResult): UserUsageResponseDto {
    return this.userUsageMapper.toDto(result);
  }
}
