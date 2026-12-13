import { createLoggerMock } from 'src/common/testing/logger.mock';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Model } from 'src/domain/models/domain/model.entity';
import {
  PermittedEmbeddingModel,
  PermittedImageGenerationModel,
  PermittedLanguageModel,
  type PermittedModel,
} from 'src/domain/models/domain/permitted-model.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import type { UUID } from 'crypto';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import { ModelProviderInfoRegistry } from 'src/domain/models/application/services/model-provider-info.registry';
import { ModelConfigurationService } from 'src/domain/models/application/services/model-configuration.service';
import { GetAvailableProvidersUseCase } from 'src/domain/rag/embeddings/application/use-cases/get-available-providers/get-available-providers.use-case';
import { GetManageableModelsByTypeQuery } from './get-manageable-models-by-type.query';
import { GetManageableModelsByTypeUseCase } from './get-manageable-models-by-type.use-case';

const orgId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
const otherOrgId = '123e4567-e89b-12d3-a456-426614174999' as UUID;

// Only OpenAI and Azure have credentials; Ayunis embeddings lack
// AYUNIS_INFERENCE_BASE_URL, as on staging when AYC-2518 was found.
const CONFIGURED_KEYS = new Set([
  'models.openai.apiKey',
  'models.azure.apiKey',
]);
const EMBEDDING_PROVIDERS = [ModelProvider.OPENAI];

function languageModel(
  name: string,
  provider: ModelProvider,
  isArchived = false,
): LanguageModel {
  return new LanguageModel({
    name,
    aliases: [name],
    displayName: name,
    provider,
    canStream: true,
    isReasoning: false,
    isArchived,
    canUseTools: true,
    canVision: false,
    contextWindowSize: 128_000,
  });
}

function embeddingModel(name: string, provider: ModelProvider): EmbeddingModel {
  return new EmbeddingModel({
    name,
    displayName: name,
    provider,
    isArchived: false,
    dimensions: EmbeddingDimensions.DIMENSION_2048,
  });
}

function imageModel(name: string, isArchived = false): ImageGenerationModel {
  return new ImageGenerationModel({
    name,
    displayName: name,
    provider: ModelProvider.AZURE,
    isArchived,
  });
}

describe('GetManageableModelsByTypeUseCase', () => {
  const logger = createLoggerMock();
  let useCase: GetManageableModelsByTypeUseCase;
  const modelsRepository = { findAll: jest.fn() };
  const permittedModelsRepository = { findAll: jest.fn() };
  const context: Record<string, unknown> = {};

  function givenCatalog(models: Model[], permits: PermittedModel[] = []) {
    modelsRepository.findAll.mockResolvedValue(models);
    permittedModelsRepository.findAll.mockResolvedValue(permits);
  }

  function listed(type: ModelType) {
    return useCase.execute(new GetManageableModelsByTypeQuery(orgId, type));
  }

  beforeEach(async () => {
    Object.assign(context, {
      userId: 'test-user-id',
      orgId,
      role: UserRole.ADMIN,
      systemRole: SystemRole.CUSTOMER,
      apiKeyId: undefined,
    });
    const module = await Test.createTestingModule({
      providers: [
        GetManageableModelsByTypeUseCase,
        ModelConfigurationService,
        { provide: ModelsRepository, useValue: modelsRepository },
        {
          provide: PermittedModelsRepository,
          useValue: permittedModelsRepository,
        },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              CONFIGURED_KEYS.has(key) ? 'configured' : undefined,
          },
        },
        {
          provide: ContextService,
          useValue: { get: (key: string) => context[key] },
        },
        {
          provide: ModelProviderInfoRegistry,
          useValue: {
            getConfigKey: (provider: ModelProvider) =>
              `models.${provider}.apiKey`,
          },
        },
        {
          provide: GetAvailableProvidersUseCase,
          useValue: { execute: () => EMBEDDING_PROVIDERS },
        },
      ],
    }).compile();
    useCase = module.get(GetManageableModelsByTypeUseCase);
    logger.log.mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('lists only available models of the requested type with their permits', async () => {
    const gpt = languageModel('gpt-4', ModelProvider.OPENAI);
    const otherGpt = languageModel('gpt-4o', ModelProvider.OPENAI);
    const permit = new PermittedLanguageModel({ model: gpt, orgId });
    givenCatalog([gpt, otherGpt, imageModel('gpt-image-1')], [permit]);

    await expect(listed(ModelType.LANGUAGE)).resolves.toEqual([
      { model: gpt, permittedModel: permit, isAvailable: true },
      { model: otherGpt, permittedModel: undefined, isAvailable: true },
    ]);
  });

  it('hides unpermitted models that are archived or whose provider is not configured, so they cannot be enabled', async () => {
    const gpt = languageModel('gpt-4', ModelProvider.OPENAI);
    givenCatalog([
      gpt,
      languageModel('legacy', ModelProvider.OPENAI, true),
      languageModel('claude', ModelProvider.ANTHROPIC),
      embeddingModel('qwen', ModelProvider.AYUNIS),
    ]);

    const languageModels = await listed(ModelType.LANGUAGE);
    const embeddingModels = await listed(ModelType.EMBEDDING);

    expect(languageModels.map((entry) => entry.model)).toEqual([gpt]);
    expect(embeddingModels).toEqual([]);
  });

  it('lists a permitted embedding model whose provider is no longer configured as unavailable, so the admin can remove it and enable another', async () => {
    const qwen = embeddingModel('qwen', ModelProvider.AYUNIS);
    const openAi = embeddingModel('text-embedding-3', ModelProvider.OPENAI);
    const permit = new PermittedEmbeddingModel({ model: qwen, orgId });
    givenCatalog([qwen, openAi], [permit]);

    await expect(listed(ModelType.EMBEDDING)).resolves.toEqual([
      { model: qwen, permittedModel: permit, isAvailable: false },
      { model: openAi, permittedModel: undefined, isAvailable: true },
    ]);
  });

  it('lists a permitted archived image-generation model as unavailable, so the admin can remove it and enable another', async () => {
    const archived = imageModel('dall-e-3', true);
    const permit = new PermittedImageGenerationModel({
      model: archived,
      orgId,
    });
    givenCatalog([archived], [permit]);

    await expect(listed(ModelType.IMAGE_GENERATION)).resolves.toEqual([
      { model: archived, permittedModel: permit, isAvailable: false },
    ]);
  });

  it('keeps hiding permitted language models that are unavailable', async () => {
    const claude = languageModel('claude', ModelProvider.ANTHROPIC);
    givenCatalog(
      [claude],
      [new PermittedLanguageModel({ model: claude, orgId })],
    );

    await expect(listed(ModelType.LANGUAGE)).resolves.toEqual([]);
  });

  it('allows a super admin who is not an admin of the organization', async () => {
    Object.assign(context, {
      orgId: otherOrgId,
      role: UserRole.USER,
      systemRole: SystemRole.SUPER_ADMIN,
    });
    givenCatalog([]);

    await expect(listed(ModelType.LANGUAGE)).resolves.toEqual([]);
  });

  it('rejects an admin of another organization', async () => {
    Object.assign(context, { orgId: otherOrgId });

    await expect(listed(ModelType.EMBEDDING)).rejects.toThrow(
      UnauthorizedAccessError,
    );
    expect(permittedModelsRepository.findAll).not.toHaveBeenCalled();
  });

  it('rejects non-admin callers', async () => {
    Object.assign(context, { role: UserRole.USER });

    await expect(listed(ModelType.LANGUAGE)).rejects.toThrow(
      UnauthorizedAccessError,
    );
    expect(modelsRepository.findAll).not.toHaveBeenCalled();
  });

  it('rejects an api key even when systemRole is super admin', async () => {
    Object.assign(context, {
      userId: undefined,
      role: undefined,
      apiKeyId: 'api-key-id',
      systemRole: SystemRole.SUPER_ADMIN,
    });

    await expect(listed(ModelType.LANGUAGE)).rejects.toThrow(
      UnauthorizedAccessError,
    );
    expect(modelsRepository.findAll).not.toHaveBeenCalled();
  });
});
