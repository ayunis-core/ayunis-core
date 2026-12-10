import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Logger,
} from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { UUID } from 'crypto';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { GetConfiguredModelsByTypeQuery } from 'src/domain/models/application/use-cases/get-configured-models-by-type/get-configured-models-by-type.query';
import { GetConfiguredModelsByTypeUseCase } from 'src/domain/models/application/use-cases/get-configured-models-by-type/get-configured-models-by-type.use-case';
import { CreatePermittedModelCommand } from 'src/domain/models/application/use-cases/create-permitted-model/create-permitted-model.command';
import { CreatePermittedModelUseCase } from 'src/domain/models/application/use-cases/create-permitted-model/create-permitted-model.use-case';
import { DeletePermittedModelCommand } from 'src/domain/models/application/use-cases/delete-permitted-model/delete-permitted-model.command';
import { DeletePermittedModelUseCase } from 'src/domain/models/application/use-cases/delete-permitted-model/delete-permitted-model.use-case';
import { GetEffectiveLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.query';
import { GetEffectiveLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-effective-language-models/get-effective-language-models.use-case';
import { GetModelProviderInfoQuery } from 'src/domain/models/application/use-cases/get-model-provider-info/get-model-provider-info.query';
import { GetModelProviderInfoUseCase } from 'src/domain/models/application/use-cases/get-model-provider-info/get-model-provider-info.use-case';
import { GetPermittedLanguageModelsQuery } from 'src/domain/models/application/use-cases/get-permitted-language-models/get-permitted-language-models.query';
import { GetPermittedLanguageModelsUseCase } from 'src/domain/models/application/use-cases/get-permitted-language-models/get-permitted-language-models.use-case';
import { GetPermittedModelsQuery } from 'src/domain/models/application/use-cases/get-permitted-models/get-permitted-models.query';
import { GetPermittedModelsUseCase } from 'src/domain/models/application/use-cases/get-permitted-models/get-permitted-models.use-case';
import { IsEmbeddingModelEnabledQuery } from 'src/domain/models/application/use-cases/is-embedding-model-enabled/is-embedding-model-enabled.query';
import { IsEmbeddingModelEnabledUseCase } from 'src/domain/models/application/use-cases/is-embedding-model-enabled/is-embedding-model-enabled.use-case';
import { UpdatePermittedModelCommand } from 'src/domain/models/application/use-cases/update-permitted-model/update-permitted-model.command';
import { UpdatePermittedModelUseCase } from 'src/domain/models/application/use-cases/update-permitted-model/update-permitted-model.use-case';
import { ModelProviderInfoRegistry } from 'src/domain/models/application/registry/model-provider-info.registry';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { CreatePermittedModelDto } from './dto/create-permitted-model.dto';
import { EmbeddingModelEnabledResponseDto } from './dto/embedding-model-enabled-response.dto';
import { ModelProviderInfoResponseDto } from './dto/model-provider-info-response.dto';
import { ModelWithConfigResponseDto } from './dto/model-with-config-response.dto';
import { PermittedEmbeddingModelResponseDto } from './dto/permitted-embedding-model-response.dto';
import { PermittedImageGenerationModelResponseDto } from './dto/permitted-image-generation-model-response.dto';
import { PermittedLanguageModelResponseDto } from './dto/permitted-language-model-response.dto';
import { PermittedOcrModelResponseDto } from './dto/permitted-ocr-model-response.dto';
import { UpdatePermittedModelDto } from './dto/update-permitted-model.dto';
import { ModelProviderInfoResponseDtoMapper } from './mappers/model-provider-info-response-dto.mapper';
import { ModelResponseDtoMapper } from './mappers/model-response-dto.mapper';
import { ModelWithConfigResponseDtoMapper } from './mappers/model-with-config-response-dto.mapper';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';

@ApiTags('models')
@Controller('models')
export class ModelsController {
  private readonly logger = new Logger(ModelsController.name);

  constructor(
    private readonly createPermittedModelUseCase: CreatePermittedModelUseCase,
    private readonly getConfiguredModelsByTypeUseCase: GetConfiguredModelsByTypeUseCase,
    private readonly getPermittedModelsUseCase: GetPermittedModelsUseCase,
    private readonly deletePermittedModelUseCase: DeletePermittedModelUseCase,
    private readonly updatePermittedModelUseCase: UpdatePermittedModelUseCase,
    private readonly getModelProviderInfoUseCase: GetModelProviderInfoUseCase,
    private readonly modelProviderInfoRegistry: ModelProviderInfoRegistry,
    private readonly modelResponseDtoMapper: ModelResponseDtoMapper,
    private readonly modelWithConfigResponseDtoMapper: ModelWithConfigResponseDtoMapper,
    private readonly modelProviderInfoResponseDtoMapper: ModelProviderInfoResponseDtoMapper,
    private readonly getPermittedLanguageModelsUseCase: GetPermittedLanguageModelsUseCase,
    private readonly getEffectiveLanguageModelsUseCase: GetEffectiveLanguageModelsUseCase,
    private readonly isEmbeddingModelEnabledUseCase: IsEmbeddingModelEnabledUseCase,
  ) {}

  @Get('available/language')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all available language models' })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved all available language models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(ModelWithConfigResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(ModelWithConfigResponseDto)
  async getAvailableLanguageModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<ModelWithConfigResponseDto[]> {
    this.logger.log('getAvailableLanguageModels');
    const availableModels = await this.getConfiguredModelsByTypeUseCase.execute(
      new GetConfiguredModelsByTypeQuery(orgId, ModelType.LANGUAGE),
    );
    const permittedModels = await this.getPermittedModelsUseCase.execute(
      new GetPermittedModelsQuery(orgId),
    );
    return this.modelWithConfigResponseDtoMapper.toDto(
      availableModels,
      permittedModels,
    );
  }

  @Get('available/embedding')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all available embedding models' })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved all available embedding models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(ModelWithConfigResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(ModelWithConfigResponseDto)
  async getAvailableEmbeddingModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<ModelWithConfigResponseDto[]> {
    this.logger.log('getAvailableEmbeddingModels');
    const availableModels = await this.getConfiguredModelsByTypeUseCase.execute(
      new GetConfiguredModelsByTypeQuery(orgId, ModelType.EMBEDDING),
    );
    const permittedModels = await this.getPermittedModelsUseCase.execute(
      new GetPermittedModelsQuery(orgId),
    );
    return this.modelWithConfigResponseDtoMapper.toDto(
      availableModels,
      permittedModels,
    );
  }

  @Get('available/image-generation')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all available image-generation models' })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved all available image-generation models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(ModelWithConfigResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async getAvailableImageGenerationModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<ModelWithConfigResponseDto[]> {
    this.logger.log('getAvailableImageGenerationModels');
    const availableModels = await this.getConfiguredModelsByTypeUseCase.execute(
      new GetConfiguredModelsByTypeQuery(orgId, ModelType.IMAGE_GENERATION),
    );
    const permittedModels = await this.getPermittedModelsUseCase.execute(
      new GetPermittedModelsQuery(orgId),
    );
    return this.modelWithConfigResponseDtoMapper.toDto(
      availableModels,
      permittedModels,
    );
  }

  @Get('available/ocr')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all available OCR models' })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved all available OCR models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(ModelWithConfigResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async getAvailableOcrModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<ModelWithConfigResponseDto[]> {
    this.logger.log('getAvailableOcrModels');
    const availableModels = await this.getConfiguredModelsByTypeUseCase.execute(
      new GetConfiguredModelsByTypeQuery(orgId, ModelType.OCR),
    );
    const permittedModels = await this.getPermittedModelsUseCase.execute(
      new GetPermittedModelsQuery(orgId),
    );
    return this.modelWithConfigResponseDtoMapper.toDto(
      availableModels,
      permittedModels,
    );
  }

  @Get('providers')
  @ApiOperation({
    summary: 'Get all available model providers with their info',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved all model providers',
    type: [ModelProviderInfoResponseDto],
  })
  @ApiExtraModels(ModelProviderInfoResponseDto)
  getProviders(): ModelProviderInfoResponseDto[] {
    this.logger.log('getProviders');
    return this.modelProviderInfoRegistry
      .getAllProviderInfos()
      .map((info) => this.modelProviderInfoResponseDtoMapper.toDto(info));
  }

  @Post('permitted')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a permitted model' })
  @ApiBody({ type: CreatePermittedModelDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Successfully created a permitted model',
  })
  @ApiResponse({ status: 400, description: 'Invalid model input' })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Model already permitted for this organization',
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(CreatePermittedModelDto)
  async createPermittedModel(
    @Body() createPermittedModelDto: CreatePermittedModelDto,
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<void> {
    const command = new CreatePermittedModelCommand(
      createPermittedModelDto.modelId,
      orgId,
      createPermittedModelDto.anonymousOnly,
      createPermittedModelDto.memoryAccess,
      createPermittedModelDto.chatHistoryAccess,
    );
    await this.createPermittedModelUseCase.execute(command);
  }

  @Delete('permitted/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a permitted model' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Successfully deleted a permitted model',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async deletePermittedModel(
    @Param('id') id: UUID,
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<void> {
    const command = new DeletePermittedModelCommand({
      orgId,
      permittedModelId: id,
    });
    await this.deletePermittedModelUseCase.execute(command);
  }

  @Patch('permitted/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a permitted model' })
  @ApiBody({ type: UpdatePermittedModelDto })
  @ApiResponse({
    status: 200,
    description: 'Successfully updated a permitted model',
    schema: {
      oneOf: [
        { $ref: getSchemaPath(PermittedLanguageModelResponseDto) },
        { $ref: getSchemaPath(PermittedEmbeddingModelResponseDto) },
        { $ref: getSchemaPath(PermittedImageGenerationModelResponseDto) },
        { $ref: getSchemaPath(PermittedOcrModelResponseDto) },
      ],
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Permitted model not found' })
  @ApiExtraModels(
    UpdatePermittedModelDto,
    PermittedLanguageModelResponseDto,
    PermittedEmbeddingModelResponseDto,
    PermittedImageGenerationModelResponseDto,
    PermittedOcrModelResponseDto,
  )
  async updatePermittedModel(
    @Param('id') id: UUID,
    @Body() updatePermittedModelDto: UpdatePermittedModelDto,
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<
    | PermittedLanguageModelResponseDto
    | PermittedEmbeddingModelResponseDto
    | PermittedImageGenerationModelResponseDto
    | PermittedOcrModelResponseDto
  > {
    const command = new UpdatePermittedModelCommand({
      permittedModelId: id,
      orgId,
      anonymousOnly: updatePermittedModelDto.anonymousOnly,
      memoryAccess: updatePermittedModelDto.memoryAccess,
      chatHistoryAccess: updatePermittedModelDto.chatHistoryAccess,
    });
    const model = await this.updatePermittedModelUseCase.execute(command);
    return this.modelResponseDtoMapper.toDto(model);
  }

  @RequireSurfaceScope(SurfaceScope.MODELS_READ)
  @Get('permitted/language-models')
  @ApiOperation({
    summary: 'Get effective permitted language models for the current user',
    description:
      'Returns the effective set of language models for the current user, ' +
      'considering team overrides. If the user is in any team with model ' +
      "override enabled, only those teams' models are returned (union). " +
      'Otherwise, org-level models are returned.',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved effective language models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(PermittedLanguageModelResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(PermittedLanguageModelResponseDto)
  async getPermittedLanguageModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
    @CurrentUser(UserProperty.ID) userId: UUID,
  ): Promise<PermittedLanguageModelResponseDto[]> {
    const query = new GetEffectiveLanguageModelsQuery(orgId, userId);
    const result = await this.getEffectiveLanguageModelsUseCase.execute(query);
    return result.models.map((model) =>
      this.modelResponseDtoMapper.toLanguageModelDto(model),
    );
  }

  @Get('permitted/language-models/org')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get org-level permitted language models (admin view)',
    description:
      'Returns only org-scoped permitted language models, ignoring team ' +
      'overrides. Used by the admin model settings page.',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved org-level language models',
    schema: {
      type: 'array',
      items: {
        $ref: getSchemaPath(PermittedLanguageModelResponseDto),
      },
    },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(PermittedLanguageModelResponseDto)
  async getOrgPermittedLanguageModels(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<PermittedLanguageModelResponseDto[]> {
    const query = new GetPermittedLanguageModelsQuery(orgId);
    const models = await this.getPermittedLanguageModelsUseCase.execute(query);
    return models.map((model) =>
      this.modelResponseDtoMapper.toLanguageModelDto(model),
    );
  }

  @Get('provider/:provider')
  @ApiOperation({
    summary: 'Get model provider information',
    description:
      'Retrieves detailed information about a specific model provider',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved model provider information',
    schema: {
      $ref: getSchemaPath(ModelProviderInfoResponseDto),
    },
  })
  @ApiResponse({ status: 404, description: 'Model provider not found' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(ModelProviderInfoResponseDto)
  getModelProviderInfo(
    @Param('provider') provider: ModelProvider,
  ): ModelProviderInfoResponseDto {
    this.logger.log({ provider }, 'getModelProviderInfo');
    const query = new GetModelProviderInfoQuery(provider);
    const entity = this.getModelProviderInfoUseCase.execute(query);
    return this.modelProviderInfoResponseDtoMapper.toDto(entity);
  }

  @RequireSurfaceScope(SurfaceScope.MODELS_READ)
  @Get('embedding/enabled')
  @ApiOperation({
    summary: 'Check if an embedding model is enabled for this org',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully checked embedding model status',
    schema: { $ref: getSchemaPath(EmbeddingModelEnabledResponseDto) },
  })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  @ApiExtraModels(EmbeddingModelEnabledResponseDto)
  async isEmbeddingModelEnabled(
    @CurrentUser(UserProperty.ORG_ID) orgId: UUID,
  ): Promise<EmbeddingModelEnabledResponseDto> {
    const query = new IsEmbeddingModelEnabledQuery(orgId);
    const isEmbeddingModelEnabled =
      await this.isEmbeddingModelEnabledUseCase.execute(query);
    return { isEmbeddingModelEnabled };
  }
}
