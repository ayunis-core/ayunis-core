import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import type { UUID } from 'crypto';
import { EmbeddingModelVectorFieldsChangingEvent } from 'src/domain/models/application/events/embedding-model-vector-fields-changing.event';
import { HasOparlVectorsOfModelQuery } from 'src/domain/oparl/application/use-cases/has-oparl-vectors-of-model/has-oparl-vectors-of-model.query';
import { HasOparlVectorsOfModelUseCase } from 'src/domain/oparl/application/use-cases/has-oparl-vectors-of-model/has-oparl-vectors-of-model.use-case';
import { OparlEmbeddingModelVectorFieldsChangingListener } from './embedding-model-vector-fields-changing.listener';

const MODEL_ID = '22222222-2222-2222-2222-222222222222' as UUID;

describe('OparlEmbeddingModelVectorFieldsChangingListener', () => {
  const hasOparlVectors = { execute: jest.fn() };
  let emitter: EventEmitter2;
  let close: () => Promise<void>;

  beforeEach(async () => {
    hasOparlVectors.execute.mockReset();
    const module = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        OparlEmbeddingModelVectorFieldsChangingListener,
        { provide: HasOparlVectorsOfModelUseCase, useValue: hasOparlVectors },
      ],
    }).compile();
    await module.init();
    emitter = module.get(EventEmitter2);
    close = () => module.close();
  });

  afterEach(() => close());

  async function announceChange(): Promise<EmbeddingModelVectorFieldsChangingEvent> {
    const event = new EmbeddingModelVectorFieldsChangingEvent(MODEL_ID, []);
    await emitter.emitAsync(
      EmbeddingModelVectorFieldsChangingEvent.EVENT_NAME,
      event,
    );
    return event;
  }

  it('rejects the change while OParl chunks hold vectors of the model', async () => {
    hasOparlVectors.execute.mockResolvedValue(true);

    const event = await announceChange();

    expect(event.vectorsInUse).toBe(true);
    expect(hasOparlVectors.execute).toHaveBeenCalledWith(
      new HasOparlVectorsOfModelQuery(MODEL_ID),
    );
  });

  it('fails the change instead of allowing it when the lookup fails', async () => {
    hasOparlVectors.execute.mockRejectedValue(new Error('database down'));

    await expect(announceChange()).rejects.toThrow('database down');
  });
});
