import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  ParseEnumPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { UsageStatsResponseDto } from 'src/domain/usage/presenters/http/dtos/usage-stats-response.dto';
import { UsageConfigResponseDto } from 'src/domain/usage/presenters/http/dtos/usage-config-response.dto';
import { CreditUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/credit-usage-response.dto';
import { ModelDistributionResponseDto } from 'src/domain/usage/presenters/http/dtos/model-distribution-response.dto';
import { UsageStatsResponseDtoMapper } from './mappers/usage-stats-response-dto.mapper';
import { ModelDistributionResponseDtoMapper } from './mappers/model-distribution-response-dto.mapper';
import { CategoryUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/category-usage-response.dto';
import { CategoryUsageResponseDtoMapper } from './mappers/category-usage-response-dto.mapper';
import { GetCategoryUsageQuery } from 'src/domain/usage/application/use-cases/get-category-usage/get-category-usage.query';
import { GetUsageConfigUseCase } from 'src/domain/usage/application/use-cases/get-usage-config/get-usage-config.use-case';
import { GetUsageConfigQuery } from 'src/domain/usage/application/use-cases/get-usage-config/get-usage-config.query';
import { parseDate } from './utils/parse-date.util';
import { UUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageUseCasesFacade } from 'src/domain/usage/presenters/http/facades/usage-use-cases.facade';
import { GetModelDistributionQuery } from 'src/domain/usage/application/use-cases/get-model-distribution/get-model-distribution.query';
import { GetUsageStatsQuery } from 'src/domain/usage/application/use-cases/get-usage-stats/get-usage-stats.query';
import { UsageConstants } from 'src/domain/usage/domain/value-objects/usage.constants';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/common/context/system-role.enum';

@ApiTags('Super Admin Usage')
@Controller('super-admin/usage')
@SystemRoles(SystemRole.SUPER_ADMIN)
export class SuperAdminUsageController {
  constructor(
    private readonly usageFacade: UsageUseCasesFacade,
    private readonly getUsageConfigUseCase: GetUsageConfigUseCase,
    private readonly usageStatsMapper: UsageStatsResponseDtoMapper,
    private readonly modelDistributionMapper: ModelDistributionResponseDtoMapper,
    private readonly categoryUsageMapper: CategoryUsageResponseDtoMapper,
  ) {}

  @Get(':orgId/config')
  @ApiOperation({
    summary: 'Get usage dashboard configuration for an organization',
  })
  @ApiParam({ name: 'orgId', description: 'Organization ID', format: 'uuid' })
  @ApiResponse({ status: 200, type: UsageConfigResponseDto })
  async getUsageConfig(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
  ): Promise<UsageConfigResponseDto> {
    return this.getUsageConfigUseCase.execute(new GetUsageConfigQuery(orgId));
  }

  @Get(':orgId/credits')
  @ApiOperation({
    summary: 'Get credit usage for an organization',
    description:
      'Returns the monthly credit budget, credits consumed this month, and credits remaining. Fields are null if the organization does not have a usage-based subscription.',
  })
  @ApiParam({ name: 'orgId', description: 'Organization ID', format: 'uuid' })
  @ApiResponse({ status: 200, type: CreditUsageResponseDto })
  async getCreditUsage(
    @Param('orgId') orgId: UUID,
  ): Promise<CreditUsageResponseDto> {
    const creditUsage = await this.usageFacade.getCreditUsage(orgId);
    return {
      monthlyCredits: creditUsage.monthlyCredits,
      creditsUsed: creditUsage.creditsUsed,
      creditsRemaining: creditUsage.creditsRemaining,
    };
  }

  @Get(':orgId/stats')
  @ApiOperation({ summary: 'Get overall usage statistics for an organization' })
  @ApiParam({ name: 'orgId', description: 'Organization ID', format: 'uuid' })
  @ApiResponse({ status: 200, type: UsageStatsResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  async getUsageStats(
    @Param('orgId') orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const query = new GetUsageStatsQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
    });
    const stats = await this.usageFacade.getUsageStats(query);
    return this.usageStatsMapper.toDto(stats);
  }

  @Get(':orgId/models')
  @ApiOperation({
    summary: 'Get usage distribution by model for an organization',
  })
  @ApiParam({ name: 'orgId', description: 'Organization ID', format: 'uuid' })
  @ApiResponse({ status: 200, type: ModelDistributionResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  @ApiQuery({ name: 'maxModels', type: Number, required: false })
  @ApiQuery({ name: 'provider', type: String, required: false })
  @ApiQuery({ name: 'modelName', type: String, required: false })
  async getModelDistribution(
    @Param('orgId') orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('maxModels') maxModels: number = UsageConstants.MAX_MODELS,
    @Query('provider', new ParseEnumPipe(ModelProvider, { optional: true }))
    provider?: ModelProvider,
    @Query('modelName') modelName?: string,
  ) {
    const query = new GetModelDistributionQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
      maxModels,
      provider,
      modelName,
    });
    const modelDistribution =
      await this.usageFacade.getModelDistribution(query);
    return this.modelDistributionMapper.toDto(modelDistribution);
  }

  @Get(':orgId/categories')
  @ApiOperation({
    summary: 'Get credits by usage category for an organization',
    description:
      'Returns the credits per category for the period and a chart-ready daily time series. Every category is listed, with 0 credits when it has no usage.',
  })
  @ApiParam({ name: 'orgId', description: 'Organization ID', format: 'uuid' })
  @ApiResponse({ status: 200, type: CategoryUsageResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  async getCategoryUsage(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<CategoryUsageResponseDto> {
    const query = new GetCategoryUsageQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
    });
    const categoryUsage = await this.usageFacade.getCategoryUsage(query);
    return this.categoryUsageMapper.toDto(categoryUsage);
  }
}
