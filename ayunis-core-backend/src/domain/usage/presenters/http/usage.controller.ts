import { Controller, Get, Query, ParseEnumPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { UserUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/user-usage-response.dto';
import { UsageConfigResponseDto } from 'src/domain/usage/presenters/http/dtos/usage-config-response.dto';
import { CreditUsageResponseDto } from 'src/domain/usage/presenters/http/dtos/credit-usage-response.dto';
import { UsageStatsResponseDto } from 'src/domain/usage/presenters/http/dtos/usage-stats-response.dto';
import { ModelDistributionResponseDto } from 'src/domain/usage/presenters/http/dtos/model-distribution-response.dto';
import { ProviderUsageChartResponseDto } from 'src/domain/usage/presenters/http/dtos/provider-usage-chart-response.dto';
import { UsageResponseMapper } from './mappers/usage-response.mapper';
import { UsageUseCasesFacade } from 'src/domain/usage/presenters/http/facades/usage-use-cases.facade';
import { GetUsageConfigUseCase } from 'src/domain/usage/application/use-cases/get-usage-config/get-usage-config.use-case';
import { parseDate } from './utils/parse-date.util';
import { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import {
  GetUserUsageQuery,
  UserUsageSortBy,
  SortOrder,
} from 'src/domain/usage/application/use-cases/get-user-usage/get-user-usage.query';
import { GetUsageStatsQuery } from 'src/domain/usage/application/use-cases/get-usage-stats/get-usage-stats.query';
import { GetModelDistributionQuery } from 'src/domain/usage/application/use-cases/get-model-distribution/get-model-distribution.query';
import { GetProviderUsageQuery } from 'src/domain/usage/application/use-cases/get-provider-usage/get-provider-usage.query';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageConstants } from 'src/domain/usage/domain/value-objects/usage.constants';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { UserRole } from 'src/common/context/role.object';

const USER_USAGE_QUERIES = {
  startDate: {
    name: 'startDate',
    type: String,
    required: false,
    description: 'Start date in ISO format',
    example: '2024-01-01T00:00:00.000Z',
  },
  endDate: {
    name: 'endDate',
    type: String,
    required: false,
    description: 'End date in ISO format',
    example: '2024-01-31T23:59:59.999Z',
  },
  limit: {
    name: 'limit',
    type: Number,
    required: false,
    description: 'Number of users per page (1-1000). Defaults to 50.',
    example: 50,
  },
  offset: {
    name: 'offset',
    type: Number,
    required: false,
    description: 'Number of users to skip for pagination. Defaults to 0.',
    example: 0,
  },
  search: {
    name: 'search',
    type: String,
    required: false,
    description: 'Search term to filter users by name or email',
    example: 'john.doe',
  },
  sortBy: {
    name: 'sortBy',
    enum: ['credits', 'requests', 'lastActivity', 'userName'],
    required: false,
    description: 'Field to sort users by. Defaults to credits.',
    example: 'credits',
  },
  sortOrder: {
    name: 'sortOrder',
    enum: ['asc', 'desc'],
    required: false,
    description: 'Sort order (ascending or descending). Defaults to desc.',
    example: 'desc',
  },
};

@ApiTags('Admin Usage')
@Controller('usage')
@Roles(UserRole.ADMIN)
export class UsageController {
  constructor(
    private readonly useCases: UsageUseCasesFacade,
    private readonly getUsageConfigUseCase: GetUsageConfigUseCase,
    private readonly mapper: UsageResponseMapper,
  ) {}

  @Get('config')
  @ApiOperation({
    summary: 'Get usage dashboard configuration',
    description:
      'Returns configuration settings for the usage dashboard, including deployment mode. This endpoint helps the frontend determine which features to show based on the deployment type.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Usage configuration retrieved successfully. Returns deployment mode information.',
    type: UsageConfigResponseDto,
  })
  async getUsageConfig(): Promise<UsageConfigResponseDto> {
    return this.getUsageConfigUseCase.execute();
  }

  @Get('credits')
  @ApiOperation({
    summary: 'Get credit usage for the current month',
    description:
      'Returns the monthly credit budget, credits consumed this month, and credits remaining. Fields are null if the organization does not have a usage-based subscription.',
  })
  @ApiResponse({
    status: 200,
    description: 'Credit usage retrieved successfully.',
    type: CreditUsageResponseDto,
  })
  async getCreditUsage(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<CreditUsageResponseDto> {
    const creditUsage = await this.useCases.getCreditUsage(orgId);
    return {
      monthlyCredits: creditUsage.monthlyCredits,
      creditsUsed: creditUsage.creditsUsed,
      creditsRemaining: creditUsage.creditsRemaining,
    };
  }

  @Get('users')
  @ApiResponse({
    status: 403,
    description: 'Individual usage is not accessible',
  })
  @ApiOperation({
    summary: 'Get usage statistics by user',
    description:
      'Returns paginated user usage statistics with search, sorting, and filtering capabilities. Includes activity status. Dates are optional - if not provided, shows all usage.',
  })
  @ApiResponse({
    status: 200,
    description:
      'User usage statistics retrieved successfully. Includes pagination metadata.',
    type: UserUsageResponseDto,
  })
  @ApiQuery(USER_USAGE_QUERIES.startDate)
  @ApiQuery(USER_USAGE_QUERIES.endDate)
  @ApiQuery(USER_USAGE_QUERIES.limit)
  @ApiQuery(USER_USAGE_QUERIES.offset)
  @ApiQuery(USER_USAGE_QUERIES.search)
  @ApiQuery(USER_USAGE_QUERIES.sortBy)
  @ApiQuery(USER_USAGE_QUERIES.sortOrder)
  async getUserUsage(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limit: number = UsageConstants.DEFAULT_USER_USAGE_LIMIT,
    @Query('offset') offset: number = 0,
    @Query('search') search?: string,
    @Query('sortBy') sortBy: UserUsageSortBy = 'credits',
    @Query('sortOrder') sortOrder: SortOrder = 'desc',
  ) {
    const query = new GetUserUsageQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
      limit,
      offset,
      searchTerm: search,
      sortBy,
      sortOrder,
    });
    const userUsage = await this.useCases.getUserUsage(query);

    return this.mapper.toUserUsageDto(userUsage);
  }

  @Get('stats')
  @ApiOperation({
    summary: 'Get overall usage statistics for the current organization',
  })
  @ApiResponse({ status: 200, type: UsageStatsResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  async getUsageStats(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const query = new GetUsageStatsQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
    });
    const stats = await this.useCases.getUsageStats(query);
    return this.mapper.toUsageStatsDto(stats);
  }

  @Get('models')
  @ApiOperation({
    summary: 'Get usage distribution by model for the current organization',
  })
  @ApiResponse({ status: 200, type: ModelDistributionResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  @ApiQuery({ name: 'maxModels', type: Number, required: false })
  @ApiQuery({ name: 'provider', type: String, required: false })
  @ApiQuery({ name: 'modelName', type: String, required: false })
  async getModelDistribution(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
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
    const modelDistribution = await this.useCases.getModelDistribution(query);
    return this.mapper.toModelDistributionDto(modelDistribution);
  }

  @Get('providers/chart')
  @ApiOperation({
    summary:
      'Get provider usage time series for the current organization (chart-ready)',
  })
  @ApiResponse({ status: 200, type: ProviderUsageChartResponseDto })
  @ApiQuery({ name: 'startDate', type: String, required: false })
  @ApiQuery({ name: 'endDate', type: String, required: false })
  @ApiQuery({ name: 'provider', type: String, required: false })
  @ApiQuery({ name: 'modelName', type: String, required: false })
  async getProviderUsageChart(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('provider', new ParseEnumPipe(ModelProvider, { optional: true }))
    provider?: ModelProvider,
    @Query('modelName') modelName?: string,
  ) {
    const query = new GetProviderUsageQuery({
      organizationId: orgId,
      startDate: startDate ? parseDate(startDate, 'startDate') : undefined,
      endDate: endDate ? parseDate(endDate, 'endDate') : undefined,
      includeTimeSeriesData: true,
      provider,
      modelName,
    });
    const providerUsage = await this.useCases.getProviderUsage(query);
    return this.mapper.toProviderUsageChartDto(providerUsage);
  }
}
