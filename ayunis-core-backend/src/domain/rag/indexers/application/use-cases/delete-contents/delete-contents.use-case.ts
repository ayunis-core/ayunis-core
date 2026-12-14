import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';
import { DeleteContentsCommand } from './delete-contents.command';

@Injectable()
export class DeleteContentsUseCase {
  private readonly logger = new Logger(DeleteContentsUseCase.name);

  constructor(private readonly indexRegistry: IndexRegistry) {}

  @HandleUnexpectedErrors(UnexpectedIndexError)
  async execute(command: DeleteContentsCommand): Promise<void> {
    this.logger.debug(
      { documentCount: command.documentIds.length },
      'Deleting contents from every index',
    );
    for (const index of this.indexRegistry.getAll()) {
      await index.deleteMany(command.documentIds);
    }
  }
}
