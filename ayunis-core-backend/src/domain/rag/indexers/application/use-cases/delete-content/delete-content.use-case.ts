import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { DeleteContentCommand } from './delete-content.command';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';

@Injectable()
export class DeleteContentUseCase {
  constructor(private readonly indexRegistry: IndexRegistry) {}

  @HandleUnexpectedErrors(UnexpectedIndexError)
  async execute(command: DeleteContentCommand): Promise<void> {
    if (command.type) {
      const index = this.indexRegistry.get(command.type);
      await index.delete(command.documentId, command.chunkIds);
      return;
    }
    const indices = this.indexRegistry.getAll();
    for (const index of indices) {
      await index.delete(command.documentId, command.chunkIds);
    }
  }
}
