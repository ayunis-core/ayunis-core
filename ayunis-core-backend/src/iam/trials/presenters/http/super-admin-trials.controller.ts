import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Logger,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiExtraModels,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { CreateTrialUseCase } from 'src/iam/trials/application/use-cases/create-trial/create-trial.use-case';
import { CreateTrialCommand } from 'src/iam/trials/application/use-cases/create-trial/create-trial.command';
import { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { GetTrialStandingQuery } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.query';
import { UpdateTrialUseCase } from 'src/iam/trials/application/use-cases/update-trial/update-trial.use-case';
import { UpdateTrialCommand } from 'src/iam/trials/application/use-cases/update-trial/update-trial.command';
import { CreateTrialRequestDto } from 'src/iam/trials/presenters/http/dtos/create-trial-request.dto';
import { UpdateTrialRequestDto } from 'src/iam/trials/presenters/http/dtos/update-trial-request.dto';
import {
  SuperAdminTrialResponseDto,
  SuperAdminTrialResponseDtoNullable,
} from 'src/iam/trials/presenters/http/dtos/super-admin-trial-response.dto';
import { SuperAdminTrialResponseDtoMapper } from 'src/iam/trials/presenters/http/mappers/super-admin-trial-response-dto.mapper';
import { TrialNotFoundError } from 'src/iam/trials/application/trial.errors';

@ApiTags('Super Admin Trials')
@Controller('super-admin/trials')
@SystemRoles(SystemRole.SUPER_ADMIN)
@ApiExtraModels(
  SuperAdminTrialResponseDto,
  SuperAdminTrialResponseDtoNullable,
  CreateTrialRequestDto,
  UpdateTrialRequestDto,
)
export class SuperAdminTrialsController {
  private readonly logger = new Logger(SuperAdminTrialsController.name);

  constructor(
    private readonly createTrialUseCase: CreateTrialUseCase,
    private readonly getTrialStandingUseCase: GetTrialStandingUseCase,
    private readonly updateTrialUseCase: UpdateTrialUseCase,
    private readonly superAdminTrialResponseDtoMapper: SuperAdminTrialResponseDtoMapper,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new trial',
    description:
      'Create a new trial for an organization. Only accessible to users with the super admin system role.',
  })
  @ApiBody({
    type: CreateTrialRequestDto,
    description: 'Trial information',
  })
  @ApiCreatedResponse({
    description: 'Successfully created trial for the super admin.',
    type: SuperAdminTrialResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid request format or validation errors.',
  })
  @ApiForbiddenResponse({
    description: 'The requester is not a super admin.',
  })
  async createTrial(
    @Body() createTrialDto: CreateTrialRequestDto,
  ): Promise<SuperAdminTrialResponseDto> {
    this.logger.log(
      {
        orgId: createTrialDto.orgId,
        creditAllowance: createTrialDto.creditAllowance,
      },
      'Creating trial',
    );

    await this.createTrialUseCase.execute(
      new CreateTrialCommand(
        createTrialDto.orgId,
        createTrialDto.creditAllowance,
      ),
    );
    return this.standingOf(createTrialDto.orgId);
  }

  @Get(':orgId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get a trial by organization ID',
    description:
      'Retrieve a trial by its organization ID. Only accessible to users with the super admin system role.',
  })
  @ApiOkResponse({
    description: 'Successfully retrieved trial for the super admin.',
    type: SuperAdminTrialResponseDtoNullable,
  })
  @ApiForbiddenResponse({
    description: 'The requester is not a super admin.',
  })
  @ApiBadRequestResponse({
    description: 'Trial not found for the organization.',
  })
  @ApiParam({
    name: 'orgId',
    required: true,
    type: String,
    description: 'The organization ID of the trial to retrieve.',
  })
  async getTrialByOrgId(
    @Param('orgId') orgId: UUID,
  ): Promise<SuperAdminTrialResponseDtoNullable> {
    const standing = await this.getTrialStandingUseCase.execute(
      new GetTrialStandingQuery(orgId),
    );
    return {
      trial: standing
        ? this.superAdminTrialResponseDtoMapper.toDto(standing)
        : undefined,
    };
  }

  @Put(':orgId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update a trial',
    description:
      'Update a trial for an organization: change its credit allowance and/or reset its usage. Only accessible to users with the super admin system role.',
  })
  @ApiBody({
    type: UpdateTrialRequestDto,
    description: 'Trial update information',
  })
  @ApiOkResponse({
    description: 'Successfully updated trial for the super admin.',
    type: SuperAdminTrialResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid request format or validation errors.',
  })
  @ApiForbiddenResponse({
    description: 'The requester is not a super admin.',
  })
  @ApiParam({
    name: 'orgId',
    required: true,
    type: String,
    description: 'The organization ID of the trial to update.',
  })
  async updateTrial(
    @Param('orgId') orgId: UUID,
    @Body() updateTrialDto: UpdateTrialRequestDto,
  ): Promise<SuperAdminTrialResponseDto> {
    this.logger.log(
      {
        orgId,
        creditAllowance: updateTrialDto.creditAllowance,
        resetUsage: updateTrialDto.resetUsage,
      },
      'Updating trial',
    );

    await this.updateTrialUseCase.execute(
      new UpdateTrialCommand({
        orgId,
        creditAllowance: updateTrialDto.creditAllowance,
        resetUsage: updateTrialDto.resetUsage,
      }),
    );
    return this.standingOf(orgId);
  }

  private async standingOf(orgId: UUID): Promise<SuperAdminTrialResponseDto> {
    const standing = await this.getTrialStandingUseCase.execute(
      new GetTrialStandingQuery(orgId),
    );
    if (!standing) {
      throw new TrialNotFoundError(orgId);
    }
    return this.superAdminTrialResponseDtoMapper.toDto(standing);
  }
}
