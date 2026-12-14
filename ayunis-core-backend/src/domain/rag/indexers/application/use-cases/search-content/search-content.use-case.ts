import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { SearchMultiContentQuery } from './search-content.query';
import type { IndexMatch } from 'src/domain/rag/indexers/domain/index-match.entity';
import { UnexpectedIndexError } from 'src/domain/rag/indexers/application/indexer.errors';

@Injectable()
export class SearchContentUseCase {
  constructor(private readonly indexRegistry: IndexRegistry) {}

  @HandleUnexpectedErrors(UnexpectedIndexError)
  async executeMulti(query: SearchMultiContentQuery): Promise<IndexMatch[]> {
    const index = this.indexRegistry.get(query.type);
    return await index.searchMulti({
      orgId: query.orgId,
      documentIds: query.documentIds,
      queries: query.queries,
      filter: { limit: query.limit ?? undefined },
    });
  }
}
