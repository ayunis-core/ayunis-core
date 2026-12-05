import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { PermittedLanguageModelDeletingEvent } from 'src/domain/models/application/events/permitted-language-model-deleting.event';
import { DefaultModelNotFoundError } from 'src/domain/models/application/models.errors';
import { ReplaceModelWithUserDefaultCommand } from 'src/domain/threads/application/use-cases/replace-model-with-user-default/replace-model-with-user-default.command';
import { ReplaceModelWithUserDefaultUseCase } from 'src/domain/threads/application/use-cases/replace-model-with-user-default/replace-model-with-user-default.use-case';
import { PermittedLanguageModelDeletingListener } from './permitted-language-model-deleting.listener';

describe('PermittedLanguageModelDeletingListener', () => {
  const orgId = randomUUID();
  const permittedModelId = randomUUID();
  const replaceModel = { execute: jest.fn() };
  let emitter: EventEmitter2;
  let close: () => Promise<void>;

  beforeEach(async () => {
    replaceModel.execute.mockReset().mockResolvedValue(undefined);
    const module = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        PermittedLanguageModelDeletingListener,
        { provide: ReplaceModelWithUserDefaultUseCase, useValue: replaceModel },
      ],
    }).compile();
    await module.init();
    emitter = module.get(EventEmitter2);
    close = () => module.close();
  });

  afterEach(() => close());

  function announceDeletion(): Promise<unknown> {
    return emitter.emitAsync(
      PermittedLanguageModelDeletingEvent.EVENT_NAME,
      new PermittedLanguageModelDeletingEvent(orgId, permittedModelId),
    );
  }

  it('moves the threads of the deleted permit to their owners’ defaults', async () => {
    await announceDeletion();

    expect(replaceModel.execute).toHaveBeenCalledWith(
      new ReplaceModelWithUserDefaultCommand({
        orgId,
        oldPermittedModelId: permittedModelId,
      }),
    );
  });

  it('fails the deletion when a thread has no other model to move to', async () => {
    replaceModel.execute.mockRejectedValue(
      new DefaultModelNotFoundError(orgId),
    );

    await expect(announceDeletion()).rejects.toBeInstanceOf(
      DefaultModelNotFoundError,
    );
  });
});
