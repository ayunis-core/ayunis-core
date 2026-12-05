import { Injectable } from '@nestjs/common';
import { UsageStatsResponseDtoMapper } from './usage-stats-response-dto.mapper';
import { CategoryUsageResponseDtoMapper } from './category-usage-response-dto.mapper';
import { UserUsageResponseDtoMapper } from './user-usage-response-dto.mapper';
import { UsageStats } from 'src/domain/usage/domain/usage-stats.entity';
import type { CategoryUsage } from 'src/domain/usage/domain/category-usage.entity';
import type { UserUsageResult } from 'src/domain/usage/application/ports/usage.repository';
import { UsageStatsResponseDto } from 'src/domain/usage/presenters/http/dto/usage-stats-response.dto';
import { CategoryUsageResponseDto } from 'src/domain/usage/presenters/http/dto/category-usage-response.dto';
import { UserUsageResponseDto } from 'src/domain/usage/presenters/http/dto/user-usage-response.dto';

@Injectable()
export class UsageResponseMapper {
  constructor(
    private readonly usageStatsMapper: UsageStatsResponseDtoMapper,
    private readonly categoryUsageMapper: CategoryUsageResponseDtoMapper,
    private readonly userUsageMapper: UserUsageResponseDtoMapper,
  ) {}

  toUsageStatsDto(stats: UsageStats): UsageStatsResponseDto {
    return this.usageStatsMapper.toDto(stats);
  }

  toCategoryUsageDto(categoryUsage: CategoryUsage[]): CategoryUsageResponseDto {
    return this.categoryUsageMapper.toDto(categoryUsage);
  }

  toUserUsageDto(result: UserUsageResult): UserUsageResponseDto {
    return this.userUsageMapper.toDto(result);
  }
}
