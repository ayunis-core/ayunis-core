import type { UUID } from 'crypto';
import type { DeleteUnreferencedSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-unreferenced-sources/delete-unreferenced-sources.use-case';
import { WorkspaceDeletionRequestedEvent } from 'src/domain/workspaces/application/events/workspace-deletion-requested.event';
import type { RemoveFavoriteReferenceUseCase } from 'src/domain/favorites/application/use-cases/remove-favorite-reference/remove-favorite-reference.use-case';
import { FavoriteReferenceType } from 'src/domain/favorites/domain/value-objects/favorite-reference-type.enum';
import type { PurgeStoragePrefixesUseCase } from 'src/domain/storage/application/use-cases/purge-storage-prefixes/purge-storage-prefixes.use-case';
import type { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { ThreadsWorkspaceDeletionRequestedListener } from './workspace-deletion-requested.listener';

const WORKSPACE_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const ORG_ID = '33333333-3333-4333-8333-333333333333' as UUID;
const THREAD_ID = '44444444-4444-4444-8444-444444444444' as UUID;
const MOVED_THREAD_ID = '55555555-5555-4555-8555-555555555555' as UUID;
const SOURCE_ID = '66666666-6666-4666-8666-666666666666' as UUID;

describe('ThreadsWorkspaceDeletionRequestedListener', () => {
  let threadsRepository: jest.Mocked<ThreadsRepository>;
  let purgeStoragePrefixesUseCase: jest.Mocked<PurgeStoragePrefixesUseCase>;
  let removeFavoriteReferenceUseCase: jest.Mocked<RemoveFavoriteReferenceUseCase>;
  let deleteUnreferencedSourcesUseCase: jest.Mocked<DeleteUnreferencedSourcesUseCase>;
  let listener: ThreadsWorkspaceDeletionRequestedListener;

  function anEvent(): WorkspaceDeletionRequestedEvent {
    return new WorkspaceDeletionRequestedEvent(WORKSPACE_ID, ORG_ID);
  }

  beforeEach(() => {
    threadsRepository = {
      findAllIdsByWorkspaceId: jest.fn().mockResolvedValue([THREAD_ID]),
      filterExistingIds: jest.fn().mockResolvedValue([]),
      findDirectSourceIdsByThreadIds: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<ThreadsRepository>;
    purgeStoragePrefixesUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<PurgeStoragePrefixesUseCase>;
    removeFavoriteReferenceUseCase = {
      execute: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<RemoveFavoriteReferenceUseCase>;
    deleteUnreferencedSourcesUseCase = {
      execute: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<DeleteUnreferencedSourcesUseCase>;
    listener = new ThreadsWorkspaceDeletionRequestedListener(
      threadsRepository,
      purgeStoragePrefixesUseCase,
      removeFavoriteReferenceUseCase,
      deleteUnreferencedSourcesUseCase,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('defers the purge instead of running it during the event', async () => {
    const event = anEvent();

    await listener.handleWorkspaceDeletionRequested(event);

    expect(purgeStoragePrefixesUseCase.execute).not.toHaveBeenCalled();
    expect(removeFavoriteReferenceUseCase.execute).not.toHaveBeenCalled();
    const tasks = event.takeCleanupTasks();
    expect(tasks).toHaveLength(1);

    await tasks[0].run();
    expect(purgeStoragePrefixesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        prefixes: [
          `${ORG_ID}/${THREAD_ID}/`,
          `generated-images/${ORG_ID}/${THREAD_ID}/`,
        ],
      }),
    );
    expect(removeFavoriteReferenceUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        referenceType: FavoriteReferenceType.Thread,
        referenceId: THREAD_ID,
      }),
    );
  });

  it('spares chats that were moved out before the delete landed', async () => {
    threadsRepository.findAllIdsByWorkspaceId.mockResolvedValue([
      THREAD_ID,
      MOVED_THREAD_ID,
    ]);
    threadsRepository.filterExistingIds.mockResolvedValue([MOVED_THREAD_ID]);
    const event = anEvent();

    await listener.handleWorkspaceDeletionRequested(event);
    await Promise.all(event.takeCleanupTasks().map((task) => task.run()));

    expect(purgeStoragePrefixesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        prefixes: [
          `${ORG_ID}/${THREAD_ID}/`,
          `generated-images/${ORG_ID}/${THREAD_ID}/`,
        ],
      }),
    );
    expect(removeFavoriteReferenceUseCase.execute).toHaveBeenCalledTimes(1);
    expect(removeFavoriteReferenceUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ referenceId: THREAD_ID }),
    );
  });

  it("defers deletion of the sources uploaded into the workspace's chats", async () => {
    threadsRepository.findAllIdsByWorkspaceId.mockResolvedValue([
      THREAD_ID,
      MOVED_THREAD_ID,
    ]);
    threadsRepository.findDirectSourceIdsByThreadIds.mockResolvedValue([
      SOURCE_ID,
    ]);
    const event = anEvent();

    await listener.handleWorkspaceDeletionRequested(event);

    expect(deleteUnreferencedSourcesUseCase.execute).not.toHaveBeenCalled();
    expect(
      threadsRepository.findDirectSourceIdsByThreadIds,
    ).toHaveBeenCalledWith([THREAD_ID, MOVED_THREAD_ID]);
    const tasks = event.takeCleanupTasks();
    expect(tasks.map((task) => task.label)).toEqual([
      'clean up cascaded workspace threads',
      'delete workspace thread sources',
    ]);

    await tasks[1].run();
    expect(deleteUnreferencedSourcesUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ sourceIds: [SOURCE_ID], orgId: ORG_ID }),
    );
  });

  it('still defers the purge when the source lookup fails', async () => {
    threadsRepository.findDirectSourceIdsByThreadIds.mockRejectedValue(
      new Error('connection lost'),
    );
    const event = anEvent();

    await expect(
      listener.handleWorkspaceDeletionRequested(event),
    ).resolves.toBeUndefined();

    expect(event.takeCleanupTasks().map((task) => task.label)).toEqual([
      'clean up cascaded workspace threads',
    ]);
  });

  it('does nothing when every chat was moved out before the delete', async () => {
    threadsRepository.filterExistingIds.mockResolvedValue([THREAD_ID]);
    const event = anEvent();

    await listener.handleWorkspaceDeletionRequested(event);
    await Promise.all(event.takeCleanupTasks().map((task) => task.run()));

    expect(purgeStoragePrefixesUseCase.execute).not.toHaveBeenCalled();
    expect(removeFavoriteReferenceUseCase.execute).not.toHaveBeenCalled();
  });

  it('registers nothing when the workspace has no chats', async () => {
    threadsRepository.findAllIdsByWorkspaceId.mockResolvedValue([]);
    const event = anEvent();

    await listener.handleWorkspaceDeletionRequested(event);

    expect(event.takeCleanupTasks()).toHaveLength(0);
  });

  it('swallows a lookup failure so it cannot block the deletion', async () => {
    threadsRepository.findAllIdsByWorkspaceId.mockRejectedValue(
      new Error('connection lost'),
    );
    const event = anEvent();

    await expect(
      listener.handleWorkspaceDeletionRequested(event),
    ).resolves.toBeUndefined();
    expect(event.takeCleanupTasks()).toHaveLength(0);
  });
});
