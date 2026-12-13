import type { UUID } from 'crypto';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { ModelsRepository } from 'src/domain/models/application/ports/models.repository.port';
import type { PermittedModelsRepository } from 'src/domain/models/application/ports/permitted-models.repository.port';
import type { ClearDefaultsByCatalogModelIdUseCase } from 'src/domain/models/application/use-cases/clear-defaults-by-catalog-model-id/clear-defaults-by-catalog-model-id.use-case';
import { EmbeddingModelVectorFieldsChangingEvent } from 'src/domain/models/application/events/embedding-model-vector-fields-changing.event';
import { EmbeddingModelInUseError } from 'src/domain/models/application/embedding-model-catalog.errors';
import { ModelAlreadyExistsError } from 'src/domain/models/application/models.errors';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { PermittedEmbeddingModel } from 'src/domain/models/domain/permitted-model.entity';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { PermittedModelScope } from 'src/domain/models/domain/value-objects/permitted-model-scope.enum';
import { UpdateEmbeddingModelCommand } from './update-embedding-model.command';
import { UpdateEmbeddingModelUseCase } from './update-embedding-model.use-case';

const modelId = '123e4567-e89b-12d3-a456-426614174001' as UUID;
const permittingOrgId = '123e4567-e89b-12d3-a456-426614174010' as UUID;

const existingModel = new EmbeddingModel({
  id: modelId,
  createdAt: new Date('2026-01-05T09:00:00Z'),
  name: 'mistral-embed',
  provider: ModelProvider.OLLAMA,
  displayName: 'Mistral Embed',
  isArchived: false,
  dimensions: EmbeddingDimensions.DIMENSION_1024,
  inputTokenCost: 0.1,
});

function commandWith(
  changes: Partial<
    ConstructorParameters<typeof UpdateEmbeddingModelCommand>[0]
  >,
): UpdateEmbeddingModelCommand {
  return new UpdateEmbeddingModelCommand({
    id: modelId,
    name: existingModel.name,
    provider: existingModel.provider,
    displayName: existingModel.displayName,
    isArchived: existingModel.isArchived,
    dimensions: existingModel.dimensions,
    inputTokenCost: existingModel.inputTokenCost,
    ...changes,
  });
}

describe('UpdateEmbeddingModelUseCase', () => {
  createLoggerMock();
  let modelsRepository: jest.Mocked<ModelsRepository>;
  let useCase: UpdateEmbeddingModelUseCase;
  let vectorsInUse: boolean;
  let announced: EmbeddingModelVectorFieldsChangingEvent[];
  let permittedModelsRepository: jest.Mocked<PermittedModelsRepository>;

  beforeEach(() => {
    vectorsInUse = false;
    announced = [];
    modelsRepository = {
      findOneEmbedding: jest.fn().mockResolvedValue(existingModel),
      findOne: jest.fn().mockResolvedValue(undefined),
      save: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ModelsRepository>;
    permittedModelsRepository = {
      findAllByCatalogModelId: jest.fn().mockResolvedValue([
        new PermittedEmbeddingModel({
          model: existingModel,
          orgId: permittingOrgId,
          scope: PermittedModelScope.ORG,
        }),
      ]),
    } as unknown as jest.Mocked<PermittedModelsRepository>;
    // Stands in for the listeners of the modules that store vectors.
    const eventEmitter = {
      emitAsync: jest.fn(
        (_name: string, event: EmbeddingModelVectorFieldsChangingEvent) => {
          announced.push(event);
          if (vectorsInUse) event.reportVectorsInUse();
          return Promise.resolve([]);
        },
      ),
    } as unknown as EventEmitter2;
    useCase = new UpdateEmbeddingModelUseCase(
      modelsRepository,
      permittedModelsRepository,
      { execute: jest.fn() } as unknown as ClearDefaultsByCatalogModelIdUseCase,
      eventEmitter,
    );
  });

  function savedModel(): EmbeddingModel {
    return modelsRepository.save.mock.calls[0][0] as EmbeddingModel;
  }

  it.each([
    ['name', { name: 'mistral-embed-2' }, ['name']],
    [
      'dimensions',
      { dimensions: EmbeddingDimensions.DIMENSION_1536 },
      ['dimensions'],
    ],
    [
      'name and dimensions',
      { name: 'bge-m3', dimensions: EmbeddingDimensions.DIMENSION_2560 },
      ['name', 'dimensions'],
    ],
  ])(
    'rejects a %s change while stored vectors of the model are in use',
    async (_change, changes, fields) => {
      vectorsInUse = true;

      const error = await useCase
        .execute(commandWith(changes))
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(EmbeddingModelInUseError);
      expect((error as EmbeddingModelInUseError).metadata).toEqual({
        modelId,
        fields,
      });
      expect(modelsRepository.save).not.toHaveBeenCalled();
    },
  );

  it('asks with the model and the orgs permitting it whether its vectors are in use', async () => {
    await useCase.execute(commandWith({ name: 'mistral-embed-2' }));

    expect(announced).toEqual([
      new EmbeddingModelVectorFieldsChangingEvent(modelId, [permittingOrgId]),
    ]);
    expect(savedModel().name).toBe('mistral-embed-2');
  });

  it('allows a provider change while stored vectors of the model are in use', async () => {
    vectorsInUse = true;

    await useCase.execute(commandWith({ provider: ModelProvider.AYUNIS }));

    expect(savedModel().provider).toBe(ModelProvider.AYUNIS);
  });

  it('keeps the creation date of the catalog model', async () => {
    await useCase.execute(commandWith({ displayName: 'Mistral Embed v1' }));

    expect(savedModel().createdAt).toEqual(new Date('2026-01-05T09:00:00Z'));
  });

  it('allows display name, cost and archive edits while stored vectors of the model are in use', async () => {
    vectorsInUse = true;

    await useCase.execute(
      commandWith({
        displayName: 'Mistral Embed (legacy)',
        inputTokenCost: 0.2,
        isArchived: true,
      }),
    );

    expect(savedModel()).toMatchObject({
      displayName: 'Mistral Embed (legacy)',
      inputTokenCost: 0.2,
      isArchived: true,
    });
  });

  it('keeps the stored price when the update omits the costs', async () => {
    await useCase.execute(commandWith({ inputTokenCost: undefined }));

    expect(savedModel()).toMatchObject({ inputTokenCost: 0.1 });
  });

  it('clears the stored price when the update sends null costs', async () => {
    await useCase.execute(
      commandWith({ inputTokenCost: null, outputTokenCost: null }),
    );

    expect(savedModel().inputTokenCost).toBeUndefined();
    expect(savedModel().outputTokenCost).toBeUndefined();
  });

  it('rejects taking the name and provider of another catalog model', async () => {
    modelsRepository.findOne.mockResolvedValue(
      new EmbeddingModel({
        id: '123e4567-e89b-12d3-a456-426614174002',
        name: 'mistral-embed',
        provider: ModelProvider.AYUNIS,
        displayName: 'Mistral Embed (Ayunis)',
        isArchived: false,
        dimensions: EmbeddingDimensions.DIMENSION_1024,
      }),
    );

    await expect(
      useCase.execute(commandWith({ provider: ModelProvider.AYUNIS })),
    ).rejects.toThrow(ModelAlreadyExistsError);
    expect(modelsRepository.save).not.toHaveBeenCalled();
  });
});
