import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';

import type { UUID } from 'crypto';
import { ThreadsUserDeletionRequestedListener } from './user-deletion-requested.listener';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { PurgeStoragePrefixesUseCase } from 'src/domain/storage/application/use-cases/purge-storage-prefixes/purge-storage-prefixes.use-case';
import { UserDeletionRequestedEvent } from 'src/iam/users/application/events/user-deletion-requested.event';
import { DeleteUnreferencedSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-unreferenced-sources/delete-unreferenced-sources.use-case';

describe('ThreadsUserDeletionRequestedListener', () => {
  let listener: ThreadsUserDeletionRequestedListener;
  let threadsRepository: {
    findAllIdsByUserId: jest.Mock;
    findDirectSourceIdsByThreadIds: jest.Mock;
  };
  let purgeStoragePrefixesUseCase: { execute: jest.Mock };
  let deleteUnreferencedSourcesUseCase: { execute: jest.Mock };

  const userId = '123e4567-e89b-12d3-a456-426614174000' as UUID;
  const orgId = '123e4567-e89b-12d3-a456-426614174002' as UUID;

  beforeEach(async () => {
    threadsRepository = {
      findAllIdsByUserId: jest.fn().mockResolvedValue([]),
      findDirectSourceIdsByThreadIds: jest.fn().mockResolvedValue([]),
    };
    purgeStoragePrefixesUseCase = {
      execute: jest.fn().mockResolvedValue({ deletedCount: 0, failedCount: 0 }),
    };
    deleteUnreferencedSourcesUseCase = {
      execute: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThreadsUserDeletionRequestedListener,
        { provide: ThreadsRepository, useValue: threadsRepository },
        {
          provide: PurgeStoragePrefixesUseCase,
          useValue: purgeStoragePrefixesUseCase,
        },
        {
          provide: DeleteUnreferencedSourcesUseCase,
          useValue: deleteUnreferencedSourcesUseCase,
        },
      ],
    }).compile();

    listener = module.get(ThreadsUserDeletionRequestedListener);
  });

  afterEach(() => jest.clearAllMocks());

  it('defers a prefix purge covering every thread owned by the deleted user', async () => {
    const threadA = '00000000-0000-0000-0000-0000000000a1' as UUID;
    const threadB = '00000000-0000-0000-0000-0000000000a2' as UUID;
    threadsRepository.findAllIdsByUserId.mockResolvedValue([threadA, threadB]);
    const event = new UserDeletionRequestedEvent(userId, orgId);

    await listener.handleUserDeletionRequested(event);

    expect(purgeStoragePrefixesUseCase.execute).not.toHaveBeenCalled();
    const tasks = event.takeCleanupTasks();
    expect(tasks).toEqual([
      { label: 'purge thread storage', run: expect.any(Function) },
    ]);

    await tasks[0].run();
    expect(purgeStoragePrefixesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        prefixes: [
          `${orgId}/${threadA}/`,
          `generated-images/${orgId}/${threadA}/`,
          `${orgId}/${threadB}/`,
          `generated-images/${orgId}/${threadB}/`,
        ],
      }),
    );
  });

  it("defers deletion of the sources uploaded into the user's threads after the purge", async () => {
    const threadA = '00000000-0000-0000-0000-0000000000a1' as UUID;
    const sourceA = '00000000-0000-0000-0000-0000000000b1' as UUID;
    const sourceB = '00000000-0000-0000-0000-0000000000b2' as UUID;
    threadsRepository.findAllIdsByUserId.mockResolvedValue([threadA]);
    threadsRepository.findDirectSourceIdsByThreadIds.mockResolvedValue([
      sourceA,
      sourceB,
    ]);
    const event = new UserDeletionRequestedEvent(userId, orgId);

    await listener.handleUserDeletionRequested(event);

    expect(deleteUnreferencedSourcesUseCase.execute).not.toHaveBeenCalled();
    const tasks = event.takeCleanupTasks();
    expect(tasks.map((task) => task.label)).toEqual([
      'purge thread storage',
      'delete thread sources',
    ]);

    await tasks[1].run();
    expect(deleteUnreferencedSourcesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceIds: [sourceA, sourceB], orgId }),
    );
  });

  it('defers nothing when the user owns no threads', async () => {
    threadsRepository.findAllIdsByUserId.mockResolvedValue([]);
    const event = new UserDeletionRequestedEvent(userId, orgId);

    await listener.handleUserDeletionRequested(event);

    expect(event.takeCleanupTasks()).toHaveLength(0);
  });

  it('still defers the prefix purge when the source lookup fails', async () => {
    const threadA = '00000000-0000-0000-0000-0000000000a1' as UUID;
    threadsRepository.findAllIdsByUserId.mockResolvedValue([threadA]);
    threadsRepository.findDirectSourceIdsByThreadIds.mockRejectedValue(
      new Error('db down'),
    );
    const event = new UserDeletionRequestedEvent(userId, orgId);

    await expect(
      listener.handleUserDeletionRequested(event),
    ).resolves.toBeUndefined();

    const tasks = event.takeCleanupTasks();
    expect(tasks.map((task) => task.label)).toEqual(['purge thread storage']);
    await tasks[0].run();
    expect(purgeStoragePrefixesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        prefixes: [
          `${orgId}/${threadA}/`,
          `generated-images/${orgId}/${threadA}/`,
        ],
      }),
    );
  });

  it('never throws even if lookup fails, so deletion is not blocked', async () => {
    threadsRepository.findAllIdsByUserId.mockRejectedValue(
      new Error('db down'),
    );
    const event = new UserDeletionRequestedEvent(userId, orgId);

    await expect(
      listener.handleUserDeletionRequested(event),
    ).resolves.toBeUndefined();
    expect(event.takeCleanupTasks()).toHaveLength(0);
  });
});
