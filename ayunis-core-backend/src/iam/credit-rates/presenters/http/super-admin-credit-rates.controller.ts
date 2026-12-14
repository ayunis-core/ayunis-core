import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { ListCreditRatesUseCase } from 'src/iam/credit-rates/application/use-cases/list-credit-rates/list-credit-rates.use-case';
import { GetCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/get-credit-rate/get-credit-rate.use-case';
import { GetCreditRateQuery } from 'src/iam/credit-rates/application/use-cases/get-credit-rate/get-credit-rate.query';
import { ListCreditRateOrgsUseCase } from 'src/iam/credit-rates/application/use-cases/list-credit-rate-orgs/list-credit-rate-orgs.use-case';
import { ListCreditRateOrgsQuery } from 'src/iam/credit-rates/application/use-cases/list-credit-rate-orgs/list-credit-rate-orgs.query';
import { CreateCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/create-credit-rate/create-credit-rate.use-case';
import { CreateCreditRateCommand } from 'src/iam/credit-rates/application/use-cases/create-credit-rate/create-credit-rate.command';
import { UpdateCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/update-credit-rate/update-credit-rate.use-case';
import { UpdateCreditRateCommand } from 'src/iam/credit-rates/application/use-cases/update-credit-rate/update-credit-rate.command';
import { DeleteCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/delete-credit-rate/delete-credit-rate.use-case';
import { DeleteCreditRateCommand } from 'src/iam/credit-rates/application/use-cases/delete-credit-rate/delete-credit-rate.command';
import { CreateCreditRateDto } from './dtos/create-credit-rate.dto';
import { UpdateCreditRateDto } from './dtos/update-credit-rate.dto';
import { CreditRateResponseDto } from './dtos/credit-rate-response.dto';
import { CreditRateOverviewResponseDto } from './dtos/credit-rate-overview-response.dto';
import { CreditRateOrgsResponseDto } from './dtos/credit-rate-orgs-response.dto';
import { ListCreditRateOrgsQueryParamsDto } from './dtos/list-credit-rate-orgs-query-params.dto';
import { CreditRateDtoMapper } from './mappers/credit-rate-dto.mapper';

@ApiTags('Super Admin Credit Rates')
@SystemRoles(SystemRole.SUPER_ADMIN)
@Controller('super-admin/credit-rates')
export class SuperAdminCreditRatesController {
  constructor(
    private readonly listCreditRates: ListCreditRatesUseCase,
    private readonly getCreditRate: GetCreditRateUseCase,
    private readonly listCreditRateOrgs: ListCreditRateOrgsUseCase,
    private readonly createCreditRate: CreateCreditRateUseCase,
    private readonly updateCreditRate: UpdateCreditRateUseCase,
    private readonly deleteCreditRate: DeleteCreditRateUseCase,
    private readonly mapper: CreditRateDtoMapper,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List all credit rates, ordered by name, with the number of organizations that have each',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [CreditRateOverviewResponseDto] })
  async findAll(): Promise<CreditRateOverviewResponseDto[]> {
    const overviews = await this.listCreditRates.execute();
    return overviews.map((overview) => this.mapper.toOverviewDto(overview));
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a credit rate with the number of organizations that have it',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CreditRateOverviewResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No credit rate has this ID (CREDIT_RATE_NOT_FOUND)',
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<CreditRateOverviewResponseDto> {
    return this.mapper.toOverviewDto(
      await this.getCreditRate.execute(new GetCreditRateQuery(id)),
    );
  }

  @Get(':id/orgs')
  @ApiOperation({
    summary: 'List the organizations that have a credit rate, ordered by name',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CreditRateOrgsResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No credit rate has this ID (CREDIT_RATE_NOT_FOUND)',
  })
  async findOrgs(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Query() { limit, offset }: ListCreditRateOrgsQueryParamsDto,
  ): Promise<CreditRateOrgsResponseDto> {
    return this.mapper.toOrgsDto(
      await this.listCreditRateOrgs.execute(
        new ListCreditRateOrgsQuery(id, { limit, offset }),
      ),
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a credit rate' })
  @ApiResponse({ status: HttpStatus.CREATED, type: CreditRateResponseDto })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The name is taken (DUPLICATE_CREDIT_RATE_NAME), or another default was set at the same time (CREDIT_RATE_DEFAULT_CONFLICT)',
  })
  async create(
    @Body() dto: CreateCreditRateDto,
  ): Promise<CreditRateResponseDto> {
    return this.mapper.toDto(
      await this.createCreditRate.execute(
        new CreateCreditRateCommand(
          dto.name,
          dto.creditsPerEuro,
          dto.isDefault,
        ),
      ),
    );
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Rename a credit rate, change its value, or mark or unmark it as the default',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CreditRateResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No credit rate has this ID (CREDIT_RATE_NOT_FOUND)',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'The name is taken (DUPLICATE_CREDIT_RATE_NAME), or another default was set at the same time (CREDIT_RATE_DEFAULT_CONFLICT)',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: UpdateCreditRateDto,
  ): Promise<CreditRateResponseDto> {
    return this.mapper.toDto(
      await this.updateCreditRate.execute(
        new UpdateCreditRateCommand(
          id,
          dto.name,
          dto.creditsPerEuro,
          dto.isDefault,
        ),
      ),
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a credit rate' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No credit rate has this ID (CREDIT_RATE_NOT_FOUND)',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Organizations have the credit rate (CREDIT_RATE_IN_USE, `metadata.orgCount`)',
  })
  async delete(@Param('id', ParseUUIDPipe) id: UUID): Promise<void> {
    await this.deleteCreditRate.execute(new DeleteCreditRateCommand(id));
  }
}
