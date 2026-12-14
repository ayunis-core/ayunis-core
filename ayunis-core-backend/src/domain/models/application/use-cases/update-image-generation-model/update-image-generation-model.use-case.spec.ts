import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { UpdateImageGenerationModelUseCase } from './update-image-generation-model.use-case';
import { UpdateImageGenerationModelCommand } from './update-image-generation-model.command';
import { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  ImageGenerationModelProviderNotSupportedError,
  ModelNotFoundByIdError,
} from 'src/domain/models/application/models.errors';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import type { UUID } from 'crypto';

describe('UpdateImageGenerationModelUseCase', () => {
  let useCase: UpdateImageGenerationModelUseCase;
  let modelsRepository: jest.Mocked<ModelsRepository>;

  const modelId = '123e4567-e89b-12d3-a456-426614174000' as UUID;

  beforeEach(async () => {
    const mockModelsRepository = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      findOneLanguage: jest.fn(),
      findOneEmbedding: jest.fn(),
      findOneImageGeneration: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateImageGenerationModelUseCase,
        ModelPolicyService,
        { provide: ModelsRepository, useValue: mockModelsRepository },
        {
          provide: PermittedModelsRepository,
          useValue: {
            findOneEmbedding: jest.fn(),
            findOneImageGeneration: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(UpdateImageGenerationModelUseCase);
    modelsRepository = module.get(ModelsRepository);
  });

  it('updates an Azure image-generation model', async () => {
    const existingModel = new ImageGenerationModel({
      id: modelId,
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
    });
    const command = new UpdateImageGenerationModelCommand({
      id: modelId,
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1 Updated',
      isArchived: false,
    });

    modelsRepository.findOne.mockResolvedValue(existingModel);
    modelsRepository.findOneImageGeneration.mockResolvedValue(existingModel);
    modelsRepository.save.mockResolvedValue();

    const result = await useCase.execute(command);

    expect(result).toBeInstanceOf(ImageGenerationModel);
    expect(result.displayName).toBe('GPT Image 1 Updated');
  });

  describe('token costs', () => {
    const pricedModel = new ImageGenerationModel({
      id: modelId,
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
      inputTokenCost: 5,
      outputTokenCost: 40,
    });

    function commandWithCosts(
      costs: Pick<
        UpdateImageGenerationModelCommand,
        'inputTokenCost' | 'outputTokenCost'
      >,
    ): UpdateImageGenerationModelCommand {
      return new UpdateImageGenerationModelCommand({
        id: modelId,
        name: 'gpt-image-1',
        provider: ModelProvider.AZURE,
        displayName: 'GPT Image 1',
        isArchived: false,
        ...costs,
      });
    }

    function savedModel(): ImageGenerationModel {
      return modelsRepository.save.mock.calls[0][0];
    }

    beforeEach(() => {
      modelsRepository.findOneImageGeneration.mockResolvedValue(pricedModel);
    });

    it('keeps the stored price when the update omits the costs', async () => {
      await useCase.execute(commandWithCosts({}));

      expect(savedModel()).toMatchObject({
        inputTokenCost: 5,
        outputTokenCost: 40,
      });
    });

    it('clears the stored price when the update sends null costs', async () => {
      await useCase.execute(
        commandWithCosts({ inputTokenCost: null, outputTokenCost: null }),
      );

      expect(savedModel().inputTokenCost).toBeUndefined();
      expect(savedModel().outputTokenCost).toBeUndefined();
    });
  });

  it('rejects non-Azure image-generation models explicitly', async () => {
    const command = new UpdateImageGenerationModelCommand({
      id: modelId,
      name: 'gpt-image-1',
      provider: ModelProvider.OPENAI,
      displayName: 'GPT Image 1',
      isArchived: false,
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      ImageGenerationModelProviderNotSupportedError,
    );
    expect(modelsRepository.findOne).not.toHaveBeenCalled();
  });

  it('throws when the target model does not exist', async () => {
    const command = new UpdateImageGenerationModelCommand({
      id: modelId,
      name: 'gpt-image-1',
      provider: ModelProvider.AZURE,
      displayName: 'GPT Image 1',
      isArchived: false,
    });

    modelsRepository.findOne.mockResolvedValue(undefined);
    modelsRepository.findOneImageGeneration.mockResolvedValue(undefined);

    await expect(useCase.execute(command)).rejects.toThrow(
      ModelNotFoundByIdError,
    );
    expect(modelsRepository.save).not.toHaveBeenCalled();
  });
});
