import { Injectable, Logger } from '@nestjs/common';
import { UUID } from 'crypto';
import { Message } from 'src/domain/messages/domain/message.entity';
import { DeleteMessageUseCase } from 'src/domain/messages/application/use-cases/delete-message/delete-message.use-case';
import { DeleteMessageCommand } from 'src/domain/messages/application/use-cases/delete-message/delete-message.command';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { ThreadNotFoundError } from 'src/domain/threads/application/threads.errors';

/**
 * Cleans up threads after a failed or interrupted run.
 * Rolls back the incomplete turn to the most recent assistant response that
 * contains no tool calls, deleting only the messages the failed run itself
 * persisted: a second run on the same thread can be mid-turn, and its
 * messages are not this run's to remove (AYC-1259).
 *
 * Only called on the error path — successful runs leave the thread in a
 * valid state by design.
 */
@Injectable()
export class MessageCleanupService {
  private readonly logger = new Logger(MessageCleanupService.name);

  constructor(
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly deleteMessageUseCase: DeleteMessageUseCase,
  ) {}

  async cleanupTrailingNonAssistantMessages(
    threadId: UUID,
    ownedMessageIds: ReadonlySet<UUID>,
  ): Promise<void> {
    try {
      const { thread: updatedThread } = await this.findThreadUseCase.execute(
        new FindThreadQuery(threadId),
      );

      if (updatedThread.messages.length === 0) {
        this.logger.warn({ threadId }, 'Thread has no messages after save');
        return;
      }

      await this.deleteUnfinishedTurn(updatedThread, ownedMessageIds);
    } catch (error) {
      // A run aborted by a thread deletion has nothing left to roll back.
      if (error instanceof ThreadNotFoundError) {
        this.logger.debug({ threadId }, 'Thread deleted; skipping cleanup');
        return;
      }
      this.logger.error(
        {
          threadId,
          err: error as Error,
        },
        'Error during message cleanup',
      );
      // Don't throw - we want to gracefully handle cleanup failures
    }
  }

  async deleteUnfinishedTurn(
    thread: Thread,
    ownedMessageIds: ReadonlySet<UUID>,
  ): Promise<void> {
    const owned = thread
      .unfinishedTurn()
      .filter((message) => ownedMessageIds.has(message.id));
    await this.deleteTrailingMessages(thread.id, owned.toReversed());
  }

  async deleteTrailingMessages(
    threadId: UUID,
    messages: Message[],
  ): Promise<void> {
    if (messages.length === 0) return;

    this.logger.log(
      {
        threadId,
        count: messages.length,
        messageIds: messages.map((m) => m.id),
      },
      'Deleting trailing messages',
    );

    for (const message of messages) {
      try {
        await this.deleteMessageUseCase.execute(
          new DeleteMessageCommand(message.id),
        );
        this.logger.debug(
          {
            messageId: message.id,
            role: message.role,
          },
          'Deleted trailing message',
        );
      } catch (error) {
        this.logger.error(
          {
            messageId: message.id,
            role: message.role,
            err: error as Error,
          },
          'Failed to delete trailing message',
        );
        // Continue with cleanup even if one deletion fails
      }
    }

    this.logger.log(
      {
        threadId,
        deletedCount: messages.length,
      },
      'Successfully cleaned up trailing messages',
    );
  }
}
