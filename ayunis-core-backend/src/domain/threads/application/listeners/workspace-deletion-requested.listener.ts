import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { UUID } from 'crypto';
import { DeleteUnreferencedSourcesCommand } from 'src/domain/sources/application/use-cases/delete-unreferenced-sources/delete-unreferenced-sources.command';
import { DeleteUnreferencedSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-unreferenced-sources/delete-unreferenced-sources.use-case';
import { FavoriteReferenceType } from 'src/domain/favorites/domain/value-objects/favorite-reference-type.enum';
import { RemoveFavoriteReferenceCommand } from 'src/domain/favorites/application/use-cases/remove-favorite-reference/remove-favorite-reference.command';
import { RemoveFavoriteReferenceUseCase } from 'src/domain/favorites/application/use-cases/remove-favorite-reference/remove-favorite-reference.use-case';
import { PurgeStoragePrefixesUseCase } from 'src/domain/storage/application/use-cases/purge-storage-prefixes/purge-storage-prefixes.use-case';
import { PurgeStoragePrefixesCommand } from 'src/domain/storage/application/use-cases/purge-storage-prefixes/purge-storage-prefixes.command';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { WorkspaceDeletionRequestedEvent } from 'src/domain/workspaces/application/events/workspace-deletion-requested.event';

/**
 * Cleans up what the `threads.workspaceId` FK cascade cannot reach when a
 * workspace is being deleted. The thread rows themselves (and their messages,
 * artifacts, generated-image records and source assignments) go with the
 * cascade; the object-storage (MinIO) blobs, the pinned-thread favorite rows
 * and the sources uploaded into the threads need explicit cleanup because
 * none of them has an FK to threads.
 *
 * Thread ids are resolved here, before the row delete, while the thread rows
 * still exist; the blobs are then purged by key prefix, which needs no rows —
 * so the purge itself is deferred until after the row delete succeeds. The
 * deferred task re-checks which of the snapshotted threads still exist: a
 * chat moved out of the workspace between the snapshot and the delete
 * survives the cascade and must keep its blobs and favorites. Its sources
 * need no such check: its surviving assignments keep them referenced. A
 * source attached after the snapshot is left to the orphaned-sources sweep.
 * Failures are logged, never thrown, so a lookup error cannot block the
 * workspace deletion.
 */
@Injectable()
export class ThreadsWorkspaceDeletionRequestedListener {
  private readonly logger = new Logger(
    ThreadsWorkspaceDeletionRequestedListener.name,
  );

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly purgeStoragePrefixesUseCase: PurgeStoragePrefixesUseCase,
    private readonly removeFavoriteReferenceUseCase: RemoveFavoriteReferenceUseCase,
    private readonly deleteUnreferencedSourcesUseCase: DeleteUnreferencedSourcesUseCase,
  ) {}

  @OnEvent(WorkspaceDeletionRequestedEvent.EVENT_NAME)
  async handleWorkspaceDeletionRequested(
    event: WorkspaceDeletionRequestedEvent,
  ): Promise<void> {
    let threadIds: UUID[];
    try {
      threadIds = await this.threadsRepository.findAllIdsByWorkspaceId(
        event.workspaceId,
      );

      if (threadIds.length === 0) {
        return;
      }

      this.logger.log(
        {
          workspaceId: event.workspaceId,
          threadCount: threadIds.length,
        },
        'Deferring thread storage cleanup for deleted workspace',
      );

      event.deferCleanup('clean up cascaded workspace threads', () =>
        this.cleanUpDeletedThreads(threadIds, event.orgId),
      );
    } catch (error) {
      this.logger.error(
        {
          workspaceId: event.workspaceId,
          err: error as Error,
        },
        'Failed to resolve thread storage for deleted workspace',
      );
      return;
    }
    // Deferred separately: a failing source lookup must not cost the purge.
    await this.deferSourceDeletion(event, threadIds);
  }

  private async deferSourceDeletion(
    event: WorkspaceDeletionRequestedEvent,
    threadIds: UUID[],
  ): Promise<void> {
    try {
      const sourceIds =
        await this.threadsRepository.findDirectSourceIdsByThreadIds(threadIds);
      if (sourceIds.length === 0) return;
      event.deferCleanup('delete workspace thread sources', async () => {
        await this.deleteUnreferencedSourcesUseCase.execute(
          new DeleteUnreferencedSourcesCommand(sourceIds, event.orgId),
        );
      });
    } catch (error) {
      this.logger.error(
        { workspaceId: event.workspaceId, err: error as Error },
        'Failed to resolve thread sources for deleted workspace',
      );
    }
  }

  private async cleanUpDeletedThreads(
    threadIds: UUID[],
    orgId: UUID,
  ): Promise<void> {
    const surviving = new Set(
      await this.threadsRepository.filterExistingIds(threadIds),
    );
    const deletedIds = threadIds.filter((id) => !surviving.has(id));
    if (deletedIds.length === 0) {
      return;
    }

    await this.purgeStoragePrefixesUseCase.execute(
      new PurgeStoragePrefixesCommand(
        deletedIds.flatMap((threadId) => [
          `${orgId}/${threadId}/`,
          `generated-images/${orgId}/${threadId}/`,
        ]),
      ),
    );
    for (const threadId of deletedIds) {
      await this.removeFavoriteReferenceUseCase.execute(
        new RemoveFavoriteReferenceCommand(
          FavoriteReferenceType.Thread,
          threadId,
        ),
      );
    }
  }
}
