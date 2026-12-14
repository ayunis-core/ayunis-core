import { Module } from '@nestjs/common';
import { ParentChildIndexerModule } from './infrastructure/adapters/parent-child-index/parent-child-indexer.module';
import { IngestBulkContentUseCase } from './application/use-cases/ingest-bulk-content/ingest-bulk-content.use-case';
import { PrepareContentEmbeddingsUseCase } from './application/use-cases/prepare-content-embeddings/prepare-content-embeddings.use-case';
import { SearchContentUseCase } from './application/use-cases/search-content/search-content.use-case';
import { DeleteContentUseCase } from './application/use-cases/delete-content/delete-content.use-case';
import { DeleteContentsUseCase } from './application/use-cases/delete-contents/delete-contents.use-case';
import { IndexRegistry } from 'src/domain/rag/indexers/application/services/indexer.registry';
import { ParentChildIndexerAdapter } from './infrastructure/adapters/parent-child-index/application/parent-child-indexer.adapter';
import { IndexType } from './domain/value-objects/index-type.enum';

@Module({
  imports: [ParentChildIndexerModule],
  providers: [
    {
      provide: IndexRegistry,
      useFactory: (parentChildIndexer: ParentChildIndexerAdapter) => {
        const indexerRegistry = new IndexRegistry();
        indexerRegistry.register(IndexType.PARENT_CHILD, parentChildIndexer);
        return indexerRegistry;
      },
      inject: [ParentChildIndexerAdapter],
    },
    IngestBulkContentUseCase,
    PrepareContentEmbeddingsUseCase,
    SearchContentUseCase,
    DeleteContentUseCase,
    DeleteContentsUseCase,
  ],
  exports: [
    IngestBulkContentUseCase,
    PrepareContentEmbeddingsUseCase,
    SearchContentUseCase,
    DeleteContentUseCase,
    DeleteContentsUseCase,
  ],
})
export class IndexersModule {}
