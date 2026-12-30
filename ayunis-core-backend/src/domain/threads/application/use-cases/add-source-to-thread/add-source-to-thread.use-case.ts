import { isUniqueConstraintViolation } from 'src/common/util/unique-constraint.util';
import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { AddSourceCommand } from './add-source.command';
import { SourceAdditionError } from 'src/domain/threads/application/threads.errors';
import { SourceAssignment } from 'src/domain/threads/domain/thread-source-assignment.entity';
import { ApplicationError } from 'src/common/errors/base.error';
import { ContextService } from 'src/common/context/services/context.service';
import { SourceAlreadyAssignedError } from 'src/domain/threads/domain/threads.errors';

@Injectable()
export class AddSourceToThreadUseCase {
  private readonly logger = new Logger(AddSourceToThreadUseCase.name);

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly contextService: ContextService,
  ) {}

  @Transactional()
  async execute(command: AddSourceCommand): Promise<void> {
    this.logger.log(
      {
        threadId: command.thread.id,
        sourceId: command.source.id,
      },
      'addSource',
    );
    try {
      const userId = this.contextService.get('userId');
      if (!userId) {
        throw new UnauthorizedException('User not authenticated');
      }

      // Load fresh thread from DB to avoid stale in-memory duplicate checks
      const freshThread = await this.threadsRepository.findOne(
        command.thread.id,
        userId,
      );
      if (!freshThread) {
        throw new SourceAdditionError(
          command.thread.id,
          new Error('Thread not found'),
        );
      }

      freshThread.assertSourceNotAssigned(command.source.id);
      freshThread.assertCanAddSources();

      return await this.threadsRepository.addSourceAssignment({
        threadId: command.thread.id,
        userId,
        sourceAssignment: new SourceAssignment({
          source: command.source,
          originSkillId: command.originSkillId,
        }),
      });
    } catch (error) {
      throw this.mapAddSourceError(error, command);
    }
  }

  private mapAddSourceError(error: unknown, command: AddSourceCommand): Error {
    if (error instanceof ApplicationError) {
      return error;
    }
    if (isUniqueConstraintViolation(error)) {
      return new SourceAlreadyAssignedError(command.source.id);
    }
    this.logger.error({ err: error as Error }, 'addSource');
    return new SourceAdditionError(command.thread.id, error as Error);
  }
}
