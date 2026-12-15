import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { ImportOrgExternalTrainingCommand } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.command';
import { ImportOrgExternalTrainingUseCase } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.use-case';
import {
  ImportOrgExternalTrainingDto,
  ImportOrgExternalTrainingResponseDto,
} from './dtos/org-external-training-import.dto';
import { ExternalTrainingDtoMapper } from 'src/iam/academy-access/presenters/http/mappers/external-training-dto.mapper';

@ApiTags('Academy Access')
@Controller('academy-access/external-training-imports')
@Roles(UserRole.ADMIN)
export class OrgExternalTrainingImportController {
  private readonly logger = new Logger(
    OrgExternalTrainingImportController.name,
  );

  constructor(
    private readonly importUseCase: ImportOrgExternalTrainingUseCase,
    private readonly mapper: ExternalTrainingDtoMapper,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Record one external completion day for many members',
    description:
      "Records each row's day as that member's external training, replacing a day already on record. A row that cannot be applied is reported with its reason and does not stop the others. An email that belongs to no member of the caller's organization is reported as not found.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: ImportOrgExternalTrainingResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'No rows, more than 1,000 rows, or a malformed row (VALIDATION_ERROR)',
  })
  async importExternalTraining(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @CurrentUser(UserProperty.ID) adminUserId: UUID,
    @Body() dto: ImportOrgExternalTrainingDto,
  ): Promise<ImportOrgExternalTrainingResponseDto> {
    this.logger.log(
      { orgId, adminUserId, rowCount: dto.rows.length },
      'importExternalTraining',
    );
    const results = await this.importUseCase.execute(
      new ImportOrgExternalTrainingCommand({
        orgId,
        adminUserId,
        rows: dto.rows,
      }),
    );
    return this.mapper.importResultsToDto(results);
  }
}
