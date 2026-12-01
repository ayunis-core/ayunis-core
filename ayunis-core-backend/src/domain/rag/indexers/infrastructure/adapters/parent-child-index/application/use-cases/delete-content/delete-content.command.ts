import type { UUID } from 'crypto';

export class DeleteContentCommand {
  documentId: UUID;
  chunkIds?: UUID[];

  constructor(params: { documentId: UUID; chunkIds?: UUID[] }) {
    this.documentId = params.documentId;
    this.chunkIds = params.chunkIds;
  }
}
