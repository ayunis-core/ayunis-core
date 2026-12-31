import { randomUUID } from 'crypto';
import type { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import type { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import {
  ModelNotFoundByIdError,
  ModelStillPermittedError,
} from 'src/domain/models/application/models.errors';
import { ModelErrorCode } from 'src/domain/models/domain/models.errors';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { DeleteModelCommand } from './delete-model.command';
import { DeleteModelUseCase } from './delete-model.use-case';

describe('DeleteModelUseCase', () => {
  const modelId = randomUUID();
  const model = new LanguageModel({
    id: modelId,
    name: 'gpt-4o-mini',
    aliases: ['gpt-4o-mini'],
    displayName: 'GPT-4o mini',
    provider: ModelProvider.OPENAI,
    canStream: true,
    canUseTools: true,
    isReasoning: false,
    canVision: true,
    contextWindowSize: 128_000,
    isArchived: false,
  });

  let modelsRepository: jest.Mocked<
    Pick<ModelsRepository, 'withCatalogModelLocked' | 'delete'>
  >;
  let permittedModelsRepository: jest.Mocked<
    Pick<PermittedModelsRepository, 'findAllByCatalogModelId'>
  >;
  let useCase: DeleteModelUseCase;

  beforeEach(() => {
    modelsRepository = {
      withCatalogModelLocked: jest.fn(),
      delete: jest.fn(),
    };
    modelsRepository.withCatalogModelLocked.mockImplementation(
      async (_id, operation) => await operation(model),
    );
    permittedModelsRepository = {
      findAllByCatalogModelId: jest.fn().mockResolvedValue([]),
    };
    useCase = new DeleteModelUseCase(
      modelsRepository as unknown as ModelsRepository,
      permittedModelsRepository as unknown as PermittedModelsRepository,
    );
  });

  it('rejects deletion while organizations still permit the model', async () => {
    permittedModelsRepository.findAllByCatalogModelId.mockResolvedValue([
      { id: randomUUID() },
    ] as never);

    const result = useCase.execute(new DeleteModelCommand(modelId));

    await expect(result).rejects.toMatchObject({
      code: ModelErrorCode.MODEL_STILL_PERMITTED,
      statusCode: 409,
    });
    await expect(result).rejects.toBeInstanceOf(ModelStillPermittedError);
    expect(modelsRepository.delete).not.toHaveBeenCalled();
  });

  it('deletes an unpermitted model', async () => {
    await useCase.execute(new DeleteModelCommand(modelId));

    expect(modelsRepository.delete).toHaveBeenCalledWith(modelId);
  });

  it('reports a missing model without checking references', async () => {
    modelsRepository.withCatalogModelLocked.mockImplementation(
      async (_id, operation) => await operation(undefined),
    );

    await expect(
      useCase.execute(new DeleteModelCommand(modelId)),
    ).rejects.toBeInstanceOf(ModelNotFoundByIdError);
    expect(
      permittedModelsRepository.findAllByCatalogModelId,
    ).not.toHaveBeenCalled();
  });
});
