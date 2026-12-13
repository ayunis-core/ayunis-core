import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceReindexScheduler } from 'src/domain/sources/application/services/source-reindex-scheduler.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { ReindexSourceIfModelChangedCommand } from './reindex-source-if-model-changed.command';

/**
 * Hands a source that just turned READY outside the document pipeline (the
 * sync engine's swapped-in replacement) to re-indexing when the org's
 * embedding model changed while it was indexed. Never fails: the source is
 * READY whatever happens here.
 */
@Injectable()
export class ReindexSourceIfModelChangedUseCase {
  private readonly logger = new Logger(ReindexSourceIfModelChangedUseCase.name);

  constructor(private readonly scheduler: SourceReindexScheduler) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute(command: ReindexSourceIfModelChangedCommand): Promise<void> {
    this.logger.log(
      { sourceId: command.sourceId, orgId: command.orgId },
      'Checking the embedding model of a ready source',
    );
    await this.scheduler.reindexIfModelChanged(command.sourceId, command.orgId);
  }
}
