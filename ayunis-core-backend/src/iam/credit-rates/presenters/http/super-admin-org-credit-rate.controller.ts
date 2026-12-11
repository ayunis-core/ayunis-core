import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { GetOrgCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/get-org-credit-rate/get-org-credit-rate.use-case';
import { GetOrgCreditRateQuery } from 'src/iam/credit-rates/application/use-cases/get-org-credit-rate/get-org-credit-rate.query';
import { SetOrgCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/set-org-credit-rate/set-org-credit-rate.use-case';
import { SetOrgCreditRateCommand } from 'src/iam/credit-rates/application/use-cases/set-org-credit-rate/set-org-credit-rate.command';
import { OrgCreditRateResponseDto } from './dtos/org-credit-rate-response.dto';
import { SetOrgCreditRateDto } from './dtos/set-org-credit-rate.dto';
import { CreditRateDtoMapper } from './mappers/credit-rate-dto.mapper';

@ApiTags('Super Admin Credit Rates')
@SystemRoles(SystemRole.SUPER_ADMIN)
@Controller('super-admin/orgs/:orgId/credit-rate')
export class SuperAdminOrgCreditRateController {
  constructor(
    private readonly getOrgCreditRate: GetOrgCreditRateUseCase,
    private readonly setOrgCreditRate: SetOrgCreditRateUseCase,
    private readonly mapper: CreditRateDtoMapper,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the credit rate of an organization' })
  @ApiResponse({ status: HttpStatus.OK, type: OrgCreditRateResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'No organization has this ID (ORG_NOT_FOUND)',
  })
  async get(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
  ): Promise<OrgCreditRateResponseDto> {
    return this.mapper.toOrgDto(
      await this.getOrgCreditRate.execute(new GetOrgCreditRateQuery(orgId)),
    );
  }

  @Put()
  @ApiOperation({
    summary: 'Assign a credit rate to an organization, or remove it with null',
  })
  @ApiResponse({ status: HttpStatus.OK, type: OrgCreditRateResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description:
      'No organization (ORG_NOT_FOUND) or no credit rate (CREDIT_RATE_NOT_FOUND) has this ID',
  })
  async set(
    @Param('orgId', ParseUUIDPipe) orgId: UUID,
    @Body() dto: SetOrgCreditRateDto,
  ): Promise<OrgCreditRateResponseDto> {
    return this.mapper.toOrgDto(
      await this.setOrgCreditRate.execute(
        new SetOrgCreditRateCommand(orgId, dto.creditRateId),
      ),
    );
  }
}
