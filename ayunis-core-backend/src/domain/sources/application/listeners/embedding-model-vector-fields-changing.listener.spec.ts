import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import type { UUID } from 'crypto';
import { EmbeddingModelVectorFieldsChangingEvent } from 'src/domain/models/application/events/embedding-model-vector-fields-changing.event';
import { HasIndexedSourceInOrgsQuery } from 'src/domain/sources/application/use-cases/has-indexed-source-in-orgs/has-indexed-source-in-orgs.query';
import { HasIndexedSourceInOrgsUseCase } from 'src/domain/sources/application/use-cases/has-indexed-source-in-orgs/has-indexed-source-in-orgs.use-case';
import { EmbeddingModelVectorFieldsChangingListener } from './embedding-model-vector-fields-changing.listener';

const MODEL_ID = '22222222-2222-2222-2222-222222222222' as UUID;
const ORG_ID = '11111111-1111-1111-1111-111111111111' as UUID;

describe('EmbeddingModelVectorFieldsChangingListener', () => {
  const hasIndexedSource = { execute: jest.fn() };
  let emitter: EventEmitter2;
  let close: () => Promise<void>;

  beforeEach(async () => {
    hasIndexedSource.execute.mockReset();
    const module = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        EmbeddingModelVectorFieldsChangingListener,
        {
          provide: HasIndexedSourceInOrgsUseCase,
          useValue: hasIndexedSource,
        },
      ],
    }).compile();
    await module.init();
    emitter = module.get(EventEmitter2);
    close = () => module.close();
  });

  afterEach(() => close());

  async function announceChange(): Promise<EmbeddingModelVectorFieldsChangingEvent> {
    const event = new EmbeddingModelVectorFieldsChangingEvent(MODEL_ID, [
      ORG_ID,
    ]);
    await emitter.emitAsync(
      EmbeddingModelVectorFieldsChangingEvent.EVENT_NAME,
      event,
    );
    return event;
  }

  it('rejects the change while documents of the permitting orgs are indexed with the model', async () => {
    hasIndexedSource.execute.mockResolvedValue(true);

    const event = await announceChange();

    expect(event.vectorsInUse).toBe(true);
    expect(hasIndexedSource.execute).toHaveBeenCalledWith(
      new HasIndexedSourceInOrgsQuery(MODEL_ID, [ORG_ID]),
    );
  });

  it('fails the change instead of allowing it when the lookup fails', async () => {
    hasIndexedSource.execute.mockRejectedValue(new Error('database down'));

    await expect(announceChange()).rejects.toThrow('database down');
  });
});
