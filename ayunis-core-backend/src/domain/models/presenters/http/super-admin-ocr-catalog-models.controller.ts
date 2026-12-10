import type { UUID } from 'crypto';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { SystemRoles } from 'src/iam/authorization/application/decorators/system-roles.decorator';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { CreateOcrModelCommand } from 'src/domain/models/application/use-cases/create-ocr-model/create-ocr-model.command';
import { CreateOcrModelUseCase } from 'src/domain/models/application/use-cases/create-ocr-model/create-ocr-model.use-case';
import { UpdateOcrModelCommand } from 'src/domain/models/application/use-cases/update-ocr-model/update-ocr-model.command';
import { UpdateOcrModelUseCase } from 'src/domain/models/application/use-cases/update-ocr-model/update-ocr-model.use-case';
import { CreateOcrModelRequestDto } from './dto/create-ocr-model-request.dto';
import { OcrModelResponseDto } from './dto/ocr-model-response.dto';
import { UpdateOcrModelRequestDto } from './dto/update-ocr-model-request.dto';
import { CatalogModelResponseDtoMapper } from './mappers/catalog-model-response-dto.mapper';

@ApiTags('Super Admin Models')
@Controller('super-admin/models')
@SystemRoles(SystemRole.SUPER_ADMIN)
@ApiExtraModels(
  CreateOcrModelRequestDto,
  UpdateOcrModelRequestDto,
  OcrModelResponseDto,
)
export class SuperAdminOcrCatalogModelsController {
  private readonly logger = new Logger(
    SuperAdminOcrCatalogModelsController.name,
  );

  constructor(
    private readonly createOcrModelUseCase: CreateOcrModelUseCase,
    private readonly updateOcrModelUseCase: UpdateOcrModelUseCase,
    private readonly catalogModelResponseDtoMapper: CatalogModelResponseDtoMapper,
  ) {}

  @Post('catalog/ocr')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new OCR model in the catalog',
    description:
      'Create a new OCR model in the master catalog. This endpoint is only accessible to super admins.',
  })
  @ApiBody({ type: CreateOcrModelRequestDto })
  @ApiCreatedResponse({
    description: 'Successfully created OCR model',
    type: OcrModelResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid model data provided' })
  @ApiConflictResponse({ description: 'Model already exists' })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async createOcrModel(
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() dto: CreateOcrModelRequestDto,
  ): Promise<OcrModelResponseDto> {
    this.logger.log(
      { modelName: dto.name, userId },
      'Creating OCR model by super admin',
    );
    const model = await this.createOcrModelUseCase.execute(
      new CreateOcrModelCommand({
        name: dto.name,
        provider: dto.provider,
        displayName: dto.displayName,
        isArchived: dto.isArchived,
      }),
    );
    return this.catalogModelResponseDtoMapper.toOcrModelDto(model);
  }

  @Patch('catalog/ocr/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update an OCR model in the catalog',
    description:
      'Update an existing OCR model in the master catalog. This endpoint is only accessible to super admins.',
  })
  @ApiParam({
    name: 'id',
    description: 'Model ID to update',
    format: 'uuid',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiBody({ type: UpdateOcrModelRequestDto })
  @ApiOkResponse({
    description: 'Successfully updated OCR model',
    type: OcrModelResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid model data provided' })
  @ApiNotFoundResponse({ description: 'Model not found' })
  @ApiConflictResponse({ description: 'Name already taken' })
  @ApiUnauthorizedResponse({
    description: 'User not authenticated or not authorized as super admin',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  async updateOcrModel(
    @Param('id') id: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Body() dto: UpdateOcrModelRequestDto,
  ): Promise<OcrModelResponseDto> {
    this.logger.log(
      { modelId: id, userId },
      'Updating OCR model by super admin',
    );
    const model = await this.updateOcrModelUseCase.execute(
      this.toUpdateCommand(id, dto),
    );
    return this.catalogModelResponseDtoMapper.toOcrModelDto(model);
  }

  private toUpdateCommand(
    id: UUID,
    dto: UpdateOcrModelRequestDto,
  ): UpdateOcrModelCommand {
    return new UpdateOcrModelCommand({
      id,
      name: dto.name,
      provider: dto.provider,
      displayName: dto.displayName,
      isArchived: dto.isArchived,
    });
  }
}
