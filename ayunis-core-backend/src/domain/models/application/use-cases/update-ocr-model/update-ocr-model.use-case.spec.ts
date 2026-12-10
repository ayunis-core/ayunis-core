import type { UUID } from 'crypto';
import { UpdateOcrModelUseCase } from './update-ocr-model.use-case';
import { UpdateOcrModelCommand } from './update-ocr-model.command';
import type { ModelsRepository } from 'src/domain/models/application/ports/models.repository';
import type { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository';
import { ModelPolicyService } from 'src/domain/models/application/services/model-policy.service';
import { ModelNotFoundByIdError } from 'src/domain/models/application/models.errors';
import { OcrModelProviderNotSupportedError } from 'src/domain/models/application/ocr-model-catalog.errors';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';

describe('UpdateOcrModelUseCase', () => {
  const modelId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const createdAt = new Date('2026-01-01T00:00:00Z');
  let useCase: UpdateOcrModelUseCase;
  let modelsRepository: jest.Mocked<
    Pick<ModelsRepository, 'findOneOcr' | 'save'>
  >;

  beforeEach(() => {
    modelsRepository = {
      findOneOcr: jest.fn().mockResolvedValue(
        new OcrModel({
          id: modelId,
          name: 'mistral-ocr-latest',
          provider: ModelProvider.MISTRAL,
          displayName: 'Mistral OCR',
          isArchived: false,
          createdAt,
        }),
      ),
      save: jest.fn().mockResolvedValue(undefined),
    };
    useCase = new UpdateOcrModelUseCase(
      modelsRepository as unknown as ModelsRepository,
      new ModelPolicyService({} as PermittedModelsRepository),
    );
  });

  const command = (provider = ModelProvider.MISTRAL) =>
    new UpdateOcrModelCommand({
      id: modelId,
      name: 'mistral-ocr-2512',
      provider,
      displayName: 'Mistral OCR 3',
      isArchived: true,
    });

  it('stores the edited fields and keeps the creation date', async () => {
    await useCase.execute(command());

    const saved = modelsRepository.save.mock.calls[0][0];
    expect(saved).toBeInstanceOf(OcrModel);
    expect(saved).toMatchObject({
      id: modelId,
      name: 'mistral-ocr-2512',
      displayName: 'Mistral OCR 3',
      isArchived: true,
      createdAt,
    });
  });

  it('rejects switching an OCR model to a provider other than Mistral', async () => {
    await expect(
      useCase.execute(command(ModelProvider.AYUNIS)),
    ).rejects.toThrow(OcrModelProviderNotSupportedError);
    expect(modelsRepository.save).not.toHaveBeenCalled();
  });

  it('does not turn a catalog model of another type into an OCR model', async () => {
    modelsRepository.findOneOcr.mockResolvedValue(undefined);

    await expect(useCase.execute(command())).rejects.toThrow(
      ModelNotFoundByIdError,
    );
    expect(modelsRepository.save).not.toHaveBeenCalled();
  });
});
