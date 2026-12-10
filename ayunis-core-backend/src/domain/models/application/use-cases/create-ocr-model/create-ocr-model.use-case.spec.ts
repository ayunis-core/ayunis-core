import { CreateOcrModelUseCase } from './create-ocr-model.use-case';
import { CreateOcrModelCommand } from './create-ocr-model.command';
import type { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import type { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import { ModelAlreadyExistsError } from 'src/domain/models/application/models.errors';
import { OcrModelProviderNotSupportedError } from 'src/domain/models/application/ocr-model-catalog.errors';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';

describe('CreateOcrModelUseCase', () => {
  let useCase: CreateOcrModelUseCase;
  let modelsRepository: jest.Mocked<Pick<ModelsRepository, 'findOne' | 'save'>>;

  beforeEach(() => {
    modelsRepository = {
      findOne: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
    };
    useCase = new CreateOcrModelUseCase(
      modelsRepository as unknown as ModelsRepository,
      new ModelPolicyService({} as PermittedModelsRepository),
    );
  });

  const command = (provider: ModelProvider) =>
    new CreateOcrModelCommand({
      name: 'mistral-ocr-latest',
      provider,
      displayName: 'Mistral OCR',
      isArchived: false,
    });

  it('stores a Mistral OCR model as an OCR catalog entry', async () => {
    await useCase.execute(command(ModelProvider.MISTRAL));

    const saved = modelsRepository.save.mock.calls[0][0];
    expect(saved).toBeInstanceOf(OcrModel);
    expect(saved).toMatchObject({
      type: ModelType.OCR,
      name: 'mistral-ocr-latest',
      provider: ModelProvider.MISTRAL,
      displayName: 'Mistral OCR',
      isArchived: false,
    });
  });

  it.each([ModelProvider.AYUNIS, ModelProvider.OPENAI])(
    'rejects an OCR model with provider %s',
    async (provider) => {
      await expect(useCase.execute(command(provider))).rejects.toThrow(
        OcrModelProviderNotSupportedError,
      );
      expect(modelsRepository.save).not.toHaveBeenCalled();
    },
  );

  it('rejects an OCR model whose name and provider are already in the catalog', async () => {
    modelsRepository.findOne.mockResolvedValue(
      new OcrModel({
        name: 'mistral-ocr-latest',
        provider: ModelProvider.MISTRAL,
        displayName: 'Existing',
        isArchived: false,
      }),
    );

    await expect(
      useCase.execute(command(ModelProvider.MISTRAL)),
    ).rejects.toThrow(ModelAlreadyExistsError);
    expect(modelsRepository.save).not.toHaveBeenCalled();
  });
});
