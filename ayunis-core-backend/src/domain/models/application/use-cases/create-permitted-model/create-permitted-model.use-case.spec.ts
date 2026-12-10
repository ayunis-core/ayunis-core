import { createLoggerMock } from 'src/common/testing/logger.mock';
jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { CreatePermittedModelUseCase } from './create-permitted-model.use-case';
import { CreatePermittedModelCommand } from './create-permitted-model.command';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import {
  PermittedEmbeddingModel,
  PermittedImageGenerationModel,
  PermittedModel,
  PermittedOcrModel,
} from 'src/domain/models/domain/permitted-model.entity';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import {
  MultipleOcrModelsNotAllowedError,
  OcrModelProviderNotSupportedError,
} from 'src/domain/models/application/ocr-model.errors';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  ImageGenerationModelProviderNotSupportedError,
  ModelNotFoundError,
  MultipleEmbeddingModelsNotAllowedError,
  MultipleImageGenerationModelsNotAllowedError,
  UnexpectedModelError,
} from 'src/domain/models/application/models.errors';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { EmbeddingModelPermittedEvent } from 'src/domain/models/application/events/embedding-model-permitted.event';

describe('CreatePermittedModelUseCase', () => {
  const logger = createLoggerMock();
  let useCase: CreatePermittedModelUseCase;
  let permittedModelsRepository: jest.Mocked<PermittedModelsRepository>;
  let modelsRepository: jest.Mocked<ModelsRepository>;
  let mockContextService: any;
  const eventEmitter = { emitAsync: jest.fn() };

  const mockOrgId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const mockUserId = '123e4567-e89b-12d3-a456-426614174003' as UUID;
  const mockModelId = '123e4567-e89b-12d3-a456-426614174001' as UUID;
  const existingPermittedModelId =
    '123e4567-e89b-12d3-a456-426614174002' as UUID;

  beforeAll(async () => {
    const mockPermittedModelsRepository = {
      create: jest.fn(),
      findAll: jest.fn(),
      delete: jest.fn(),
      findOne: jest.fn(),
      findOneEmbedding: jest.fn(),
      findOneImageGeneration: jest.fn(),
      findOneOcr: jest.fn(),
      deleteArchivedOcr: jest.fn(),
    };

    const mockModelsRepository = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      findOneLanguage: jest.fn(),
      findOneEmbedding: jest.fn(),
      findOneImageGeneration: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    mockContextService = {
      get: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreatePermittedModelUseCase,
        ModelPolicyService,
        {
          provide: PermittedModelsRepository,
          useValue: mockPermittedModelsRepository,
        },
        { provide: ModelsRepository, useValue: mockModelsRepository },
        { provide: ContextService, useValue: mockContextService },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    useCase = module.get<CreatePermittedModelUseCase>(
      CreatePermittedModelUseCase,
    );
    permittedModelsRepository = module.get(PermittedModelsRepository);
    modelsRepository = module.get(ModelsRepository);

    // Configure ContextService mock
    mockContextService.get.mockImplementation((key: string) => {
      if (key === 'userId') return mockUserId;
      if (key === 'orgId') return mockOrgId;
      if (key === 'role') return UserRole.ADMIN;
      if (key === 'systemRole') return SystemRole.CUSTOMER;
      return null;
    });

    // Mock logger
    logger.log.mockImplementation();
    logger.error.mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('should create permitted model successfully', async () => {
      // Arrange
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new LanguageModel({
        id: mockModelId,
        name: 'gpt-4',
        aliases: ['gpt-4'],
        displayName: 'gpt-4',
        provider: ModelProvider.OPENAI,
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: true,
        canVision: false,
        contextWindowSize: 128_000,
      });

      const mockPermittedModel = new PermittedModel({
        model: mockModel,
        orgId: mockOrgId,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.create.mockResolvedValue(mockPermittedModel);

      const logSpy = logger.log;

      // Act
      const result = await useCase.execute(command);

      // Assert
      expect(modelsRepository.findOne).toHaveBeenCalledWith({
        id: mockModelId,
      });
      expect(permittedModelsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: mockModel,
          orgId: mockOrgId,
        }),
      );
      expect(result).toBe(mockPermittedModel);

      expect(logSpy).toHaveBeenCalledWith(
        { modelId: mockModelId, orgId: mockOrgId },
        'execute',
      );
    });

    it('should throw ModelNotFoundError when model is not found', async () => {
      // Arrange
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      modelsRepository.findOne.mockResolvedValue(undefined);

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        ModelNotFoundError,
      );

      expect(modelsRepository.findOne).toHaveBeenCalledWith({
        id: mockModelId,
      });
      expect(permittedModelsRepository.create).not.toHaveBeenCalled();
    });

    it('wraps non-ApplicationError repository failures in UnexpectedModelError', async () => {
      // Arrange
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new LanguageModel({
        id: mockModelId,
        name: 'gpt-4',
        aliases: ['gpt-4'],
        displayName: 'gpt-4',
        provider: ModelProvider.OPENAI,
        canStream: true,
        isReasoning: false,
        isArchived: false,
        canUseTools: true,
        canVision: false,
        contextWindowSize: 128_000,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);

      const repositoryError = new Error('Database constraint violation');
      permittedModelsRepository.create.mockRejectedValue(repositoryError);

      const errorSpy = logger.error;

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        UnexpectedModelError,
      );

      expect(permittedModelsRepository.create).toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith(
        { err: repositoryError },
        'Error creating permitted model',
      );
    });

    it('should reject non-Azure image-generation models explicitly', async () => {
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new ImageGenerationModel({
        id: mockModelId,
        name: 'gpt-image-1',
        displayName: 'GPT Image 1',
        provider: ModelProvider.OPENAI,
        isArchived: false,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);

      await expect(useCase.execute(command)).rejects.toThrow(
        ImageGenerationModelProviderNotSupportedError,
      );
      expect(permittedModelsRepository.create).not.toHaveBeenCalled();
    });

    describe('OCR models', () => {
      const ocrModel = (
        provider: ModelProvider = ModelProvider.MISTRAL,
      ): OcrModel =>
        new OcrModel({
          id: mockModelId,
          name: 'mistral-ocr-2512',
          displayName: 'Mistral OCR',
          provider,
          isArchived: false,
        });

      it('permits an OCR model to an org that has none', async () => {
        modelsRepository.findOne.mockResolvedValue(ocrModel());
        permittedModelsRepository.findOneOcr.mockResolvedValue(null);
        permittedModelsRepository.create.mockImplementation((permit) =>
          Promise.resolve(permit),
        );

        const created = await useCase.execute(
          new CreatePermittedModelCommand(mockModelId, mockOrgId),
        );

        expect(created.model).toBeInstanceOf(OcrModel);
        expect(created.orgId).toBe(mockOrgId);
      });

      it("removes the org's permits of archived OCR models before permitting another, so unarchiving cannot leave two", async () => {
        modelsRepository.findOne.mockResolvedValue(ocrModel());
        permittedModelsRepository.findOneOcr.mockResolvedValue(null);
        permittedModelsRepository.create.mockImplementation((permit) =>
          Promise.resolve(permit),
        );

        await useCase.execute(
          new CreatePermittedModelCommand(mockModelId, mockOrgId),
        );

        expect(
          permittedModelsRepository.deleteArchivedOcr,
        ).toHaveBeenCalledWith(mockOrgId);
        expect(
          permittedModelsRepository.deleteArchivedOcr.mock
            .invocationCallOrder[0],
        ).toBeLessThan(
          permittedModelsRepository.create.mock.invocationCallOrder[0],
        );
      });

      it('rejects a second OCR model for an org that already has one', async () => {
        modelsRepository.findOne.mockResolvedValue(ocrModel());
        permittedModelsRepository.findOneOcr.mockResolvedValue(
          new PermittedOcrModel({
            id: existingPermittedModelId,
            orgId: mockOrgId,
            model: new OcrModel({
              name: 'mistral-ocr-latest',
              displayName: 'Mistral OCR Latest',
              provider: ModelProvider.MISTRAL,
              isArchived: false,
            }),
          }),
        );

        await expect(
          useCase.execute(
            new CreatePermittedModelCommand(mockModelId, mockOrgId),
          ),
        ).rejects.toThrow(MultipleOcrModelsNotAllowedError);
        expect(permittedModelsRepository.create).not.toHaveBeenCalled();
      });

      it('rejects an OCR model of a provider OCR does not support', async () => {
        modelsRepository.findOne.mockResolvedValue(
          ocrModel(ModelProvider.OPENAI),
        );

        await expect(
          useCase.execute(
            new CreatePermittedModelCommand(mockModelId, mockOrgId),
          ),
        ).rejects.toThrow(OcrModelProviderNotSupportedError);
        expect(permittedModelsRepository.create).not.toHaveBeenCalled();
      });
    });

    it('should create an Azure image-generation permitted model', async () => {
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new ImageGenerationModel({
        id: mockModelId,
        name: 'gpt-image-1',
        displayName: 'GPT Image 1',
        provider: ModelProvider.AZURE,
        isArchived: false,
      });
      const mockPermittedModel = new PermittedModel({
        model: mockModel,
        orgId: mockOrgId,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.create.mockResolvedValue(mockPermittedModel);

      const result = await useCase.execute(command);

      expect(permittedModelsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: mockModel,
          orgId: mockOrgId,
        }),
      );
      expect(result).toBe(mockPermittedModel);
    });

    it('announces a permitted embedding model and runs its queued work only after the permit is stored', async () => {
      const mockModel = new EmbeddingModel({
        id: mockModelId,
        name: 'text-embedding-3',
        displayName: 'Text Embedding 3',
        provider: ModelProvider.OPENAI,
        isArchived: false,
        dimensions: EmbeddingDimensions.DIMENSION_1536,
      });
      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.findOneEmbedding.mockResolvedValue(null);
      permittedModelsRepository.create.mockImplementation((model) =>
        Promise.resolve(model),
      );
      const steps: string[] = [];
      eventEmitter.emitAsync.mockImplementation(
        (_name: string, event: EmbeddingModelPermittedEvent) => {
          steps.push(`flag sources of ${event.orgId}`);
          event.afterCommit(async () => {
            steps.push('queue re-index jobs');
          });
          return Promise.resolve([]);
        },
      );

      await useCase.execute(
        new CreatePermittedModelCommand(mockModelId, mockOrgId),
      );

      expect(steps).toEqual([
        `flag sources of ${mockOrgId}`,
        'queue re-index jobs',
      ]);
    });

    it('queues no re-index work when flagging the sources failed', async () => {
      const mockModel = new EmbeddingModel({
        id: mockModelId,
        name: 'text-embedding-3',
        displayName: 'Text Embedding 3',
        provider: ModelProvider.OPENAI,
        isArchived: false,
        dimensions: EmbeddingDimensions.DIMENSION_1536,
      });
      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.findOneEmbedding.mockResolvedValue(null);
      permittedModelsRepository.create.mockImplementation((model) =>
        Promise.resolve(model),
      );
      const queue = jest.fn();
      eventEmitter.emitAsync.mockImplementation(
        (_name: string, event: EmbeddingModelPermittedEvent) => {
          event.afterCommit(queue);
          return Promise.reject(new Error('database unavailable'));
        },
      );

      await expect(
        useCase.execute(
          new CreatePermittedModelCommand(mockModelId, mockOrgId),
        ),
      ).rejects.toThrow(UnexpectedModelError);
      expect(queue).not.toHaveBeenCalled();
    });

    it('rejects creating a second embedding model for the org', async () => {
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new EmbeddingModel({
        id: mockModelId,
        name: 'text-embedding-3',
        displayName: 'Text Embedding 3',
        provider: ModelProvider.OPENAI,
        isArchived: false,
        dimensions: EmbeddingDimensions.DIMENSION_1536,
      });
      const existing = new PermittedEmbeddingModel({
        id: existingPermittedModelId,
        model: mockModel,
        orgId: mockOrgId,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.findOneEmbedding.mockResolvedValue(existing);

      await expect(useCase.execute(command)).rejects.toThrow(
        MultipleEmbeddingModelsNotAllowedError,
      );
      expect(permittedModelsRepository.create).not.toHaveBeenCalled();
    });

    it('rejects creating a second org-scoped image-generation model', async () => {
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      const mockModel = new ImageGenerationModel({
        id: mockModelId,
        name: 'gpt-image-1',
        displayName: 'GPT Image 1',
        provider: ModelProvider.AZURE,
        isArchived: false,
      });
      const existing = new PermittedImageGenerationModel({
        id: existingPermittedModelId,
        model: mockModel,
        orgId: mockOrgId,
      });

      modelsRepository.findOne.mockResolvedValue(mockModel);
      permittedModelsRepository.findOneImageGeneration.mockResolvedValue(
        existing,
      );

      await expect(useCase.execute(command)).rejects.toThrow(
        MultipleImageGenerationModelsNotAllowedError,
      );
      expect(permittedModelsRepository.create).not.toHaveBeenCalled();
    });

    it('should re-throw ModelNotFoundError without logging', async () => {
      // Arrange
      const command = new CreatePermittedModelCommand(mockModelId, mockOrgId);

      modelsRepository.findOne.mockResolvedValue(undefined);

      const errorSpy = logger.error;

      // Act & Assert
      await expect(useCase.execute(command)).rejects.toThrow(
        ModelNotFoundError,
      );

      // Should not log error for ModelNotFoundError as it's a business logic error
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });
});
