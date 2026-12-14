import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { CollectUsageAsyncService } from 'src/domain/usage/application/services/collect-usage-async.service';
import { UnexpectedUsageError } from 'src/domain/usage/application/usage.errors';
import { CollectCriticalUsageCommand } from './collect-critical-usage.command';

/**
 * Persists usage and resolves only once it is saved, so a paid call can fail
 * when its usage could not be recorded. The persisted entry is announced
 * through `UsageCollectedEvent`.
 */
@Injectable()
export class CollectCriticalUsageUseCase {
  constructor(private readonly collectUsage: CollectUsageAsyncService) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(command: CollectCriticalUsageCommand): Promise<void> {
    await this.collectUsage.collectCritical(command, command.executionPath);
  }
}
