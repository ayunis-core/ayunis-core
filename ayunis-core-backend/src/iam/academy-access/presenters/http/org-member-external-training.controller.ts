import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { UserRole } from 'src/common/context/role.object';
import { GetOrgMemberExternalTrainingQuery } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.query';
import { GetOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/get-org-member-external-training/get-org-member-external-training.use-case';
import { RemoveOrgMemberExternalTrainingCommand } from 'src/iam/academy-access/application/use-cases/remove-org-member-external-training/remove-org-member-external-training.command';
import { RemoveOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/remove-org-member-external-training/remove-org-member-external-training.use-case';
import { SetOrgMemberExternalTrainingCommand } from 'src/iam/academy-access/application/use-cases/set-org-member-external-training/set-org-member-external-training.command';
import { SetOrgMemberExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/set-org-member-external-training/set-org-member-external-training.use-case';
import {
  OrgMemberExternalTrainingResponseDto,
  SetOrgMemberExternalTrainingDto,
} from './dtos/org-member-external-training.dto';
import { ExternalTrainingDtoMapper } from 'src/iam/academy-access/presenters/http/mappers/external-training-dto.mapper';

const NOT_A_MEMBER = 'The user is not a member of the organization';

@ApiTags('Academy Access')
@Controller('academy-access/org-certificates/:userId/external-training')
@Roles(UserRole.ADMIN)
@ApiParam({ name: 'userId', format: 'uuid' })
export class OrgMemberExternalTrainingController {
  private readonly logger = new Logger(
    OrgMemberExternalTrainingController.name,
  );

  constructor(
    private readonly getUseCase: GetOrgMemberExternalTrainingUseCase,
    private readonly setUseCase: SetOrgMemberExternalTrainingUseCase,
    private readonly removeUseCase: RemoveOrgMemberExternalTrainingUseCase,
    private readonly mapper: ExternalTrainingDtoMapper,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      "A member's recorded external training, beside their Academy chapters",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: OrgMemberExternalTrainingResponseDto,
  })
  @ApiNotFoundResponse({ description: NOT_A_MEMBER })
  async getExternalTraining(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @Param('userId', ParseUUIDPipe) userId: UUID,
  ): Promise<OrgMemberExternalTrainingResponseDto> {
    const training = await this.getUseCase.execute(
      new GetOrgMemberExternalTrainingQuery({ orgId, userId }),
    );
    return this.mapper.toDto(training);
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Record or change the day of a member's external training",
    description:
      "One external training per member; the last write wins. It stands beside the member's own Academy completion and changes neither that nor any chapter. A member with a valid external training may use chat immediately.",
  })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({
    description:
      'The day is not a calendar day (VALIDATION_ERROR), lies in the future (EXTERNAL_TRAINING_DATE_IN_FUTURE) or its validity period has already ended (EXTERNAL_TRAINING_DATE_OUTSIDE_VALIDITY)',
  })
  @ApiNotFoundResponse({ description: NOT_A_MEMBER })
  async setExternalTraining(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @CurrentUser(UserProperty.ID) adminUserId: UUID,
    @Param('userId', ParseUUIDPipe) userId: UUID,
    @Body() dto: SetOrgMemberExternalTrainingDto,
  ): Promise<void> {
    this.logger.log({ orgId, userId, adminUserId }, 'setExternalTraining');
    await this.setUseCase.execute(
      new SetOrgMemberExternalTrainingCommand({
        orgId,
        adminUserId,
        userId,
        completedOn: dto.completedOn,
      }),
    );
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Remove a member's external training",
    description:
      'Leaves what the member earned in the Academy exactly as it is. Answers 204 whether or not a training was on record.',
  })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: NOT_A_MEMBER })
  async removeExternalTraining(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @CurrentUser(UserProperty.ID) adminUserId: UUID,
    @Param('userId', ParseUUIDPipe) userId: UUID,
  ): Promise<void> {
    this.logger.log({ orgId, userId, adminUserId }, 'removeExternalTraining');
    await this.removeUseCase.execute(
      new RemoveOrgMemberExternalTrainingCommand({ orgId, userId }),
    );
  }
}
