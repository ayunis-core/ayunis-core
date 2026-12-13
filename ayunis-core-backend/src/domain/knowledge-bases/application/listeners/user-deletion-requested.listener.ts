import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { UUID } from 'crypto';
import { UserDeletionRequestedEvent } from 'src/iam/users/application/events/user-deletion-requested.event';
import { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { CleanupSourceProcessingCommand } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.command';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { DeleteSourcesCommand } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.command';
import { DeleteSourcesUseCase } from 'src/domain/sources/application/use-cases/delete-sources/delete-sources.use-case';
import { KnowledgeBaseRepository } from 'src/domain/knowledge-bases/application/ports/knowledge-base.repository.port';

/**
 * Snapshots the sources of a user's personal knowledge bases before the
 * database cascade removes them. Workspace knowledge bases belong to the
 * workspace and survive the user; a workspace left without members is deleted
 * through its own deletion flow. Processing cleanup, the
 * release of retained originals (whose keys only the snapshot still knows
 * once the rows are gone) and index deletion are deferred until the user row
 * has been deleted successfully. Failures are logged and never block user
 * deletion.
 */
@Injectable()
export class KnowledgeBasesUserDeletionRequestedListener {
  private readonly logger = new Logger(
    KnowledgeBasesUserDeletionRequestedListener.name,
  );

  constructor(
    private readonly knowledgeBaseRepository: KnowledgeBaseRepository,
    private readonly cleanupSourceProcessingUseCase: CleanupSourceProcessingUseCase,
    private readonly deleteSourcesUseCase: DeleteSourcesUseCase,
  ) {}

  @OnEvent(UserDeletionRequestedEvent.EVENT_NAME)
  async handleUserDeletionRequested(
    event: UserDeletionRequestedEvent,
  ): Promise<void> {
    try {
      const knowledgeBases = await this.knowledgeBaseRepository.findAllByUserId(
        event.userId,
      );

      if (knowledgeBases.length === 0) {
        return;
      }

      const sources =
        await this.knowledgeBaseRepository.findSourcesByKnowledgeBaseIds(
          knowledgeBases.map((knowledgeBase) => knowledgeBase.id),
        );
      if (sources.length === 0) {
        return;
      }

      const sourceIds = sources.map((source) => source.id);
      const processingSourceIds = sources
        .filter((source) => source.status === SourceStatus.PROCESSING)
        .map((source) => source.id);
      const storageKeys = sources
        .map((source) => source.storageKey)
        .filter((key): key is string => typeof key === 'string');

      this.logger.log(
        {
          userId: event.userId,
          knowledgeBaseCount: knowledgeBases.length,
          sourceCount: sourceIds.length,
        },
        'Deferring knowledge base source cleanup for deleted user',
      );

      this.deferSourceCleanup(event, {
        sourceIds,
        processingSourceIds,
        storageKeys,
      });
    } catch (error) {
      this.logger.error(
        {
          userId: event.userId,
          err: error as Error,
        },
        'Failed to resolve knowledge base sources for deleted user',
      );
    }
  }

  private deferSourceCleanup(
    event: UserDeletionRequestedEvent,
    snapshot: {
      sourceIds: UUID[];
      processingSourceIds: UUID[];
      storageKeys: string[];
    },
  ): void {
    if (
      snapshot.processingSourceIds.length > 0 ||
      snapshot.storageKeys.length > 0
    ) {
      event.deferCleanup('cleanup knowledge base source processing', () =>
        this.cleanupSourceProcessingUseCase.execute(
          new CleanupSourceProcessingCommand(
            snapshot.processingSourceIds,
            event.orgId,
            snapshot.storageKeys,
          ),
        ),
      );
    }
    event.deferCleanup('delete knowledge base source indexes', () =>
      this.deleteSourcesUseCase.execute(
        new DeleteSourcesCommand(snapshot.sourceIds, event.orgId),
      ),
    );
  }
}
