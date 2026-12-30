import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { MemoryRepository } from 'src/domain/memory/application/ports/memory.repository.port';
import {
  MemoryEntryLimitReachedError,
  UnexpectedMemoryError,
} from 'src/domain/memory/application/memory.errors';
import { MemoryEntry } from 'src/domain/memory/domain/memory-entry.entity';
import { MEMORY_MAX_ENTRIES_PER_USER } from 'src/domain/memory/domain/memory.constants';
import { UpsertMemoryEntryCommand } from './upsert-memory-entry.command';

@Injectable()
export class UpsertMemoryEntryUseCase {
  private readonly logger = new Logger(UpsertMemoryEntryUseCase.name);

  constructor(
    private readonly memoryRepository: MemoryRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMemoryError)
  async execute(command: UpsertMemoryEntryCommand): Promise<MemoryEntry> {
    const { userId } = getRequiredUserContext(this.contextService);
    const { key, content, description } = command;
    this.logger.log(
      { userId, key, contentLength: content.trim().length },
      'execute',
    );

    const saved = await this.memoryRepository.upsertWithinLimit(
      MemoryEntry.create({ userId, key, content, description }),
      {
        limit: MEMORY_MAX_ENTRIES_PER_USER,
        keepDescription: description === undefined,
      },
    );
    if (!saved) {
      throw new MemoryEntryLimitReachedError();
    }
    return saved;
  }
}
