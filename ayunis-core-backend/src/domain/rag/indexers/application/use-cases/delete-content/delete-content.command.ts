import type { UUID } from 'crypto';
import type { IndexType } from 'src/domain/rag/indexers/domain/value-objects/index-type.enum';

export class DeleteContentCommand {
  documentId: UUID;
  type?: IndexType;
  /** Only the entries of these ingested chunks; every entry of the document without it. */
  chunkIds?: UUID[];

  constructor(params: {
    documentId: UUID;
    type?: IndexType;
    chunkIds?: UUID[];
  }) {
    this.documentId = params.documentId;
    this.type = params.type;
    this.chunkIds = params.chunkIds;
  }
}
