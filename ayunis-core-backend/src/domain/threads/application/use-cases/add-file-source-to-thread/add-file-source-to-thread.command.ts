import type { UUID } from 'crypto';
import type { UploadedFileRef } from 'src/common/util/source-file-upload';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

/** A file whose bytes are already in memory, such as one an MCP server sent. */
export interface InMemoryFile {
  readonly originalname: string;
  readonly mimetype: string;
  readonly data: Buffer;
}

export class AddFileSourceToThreadCommand {
  public readonly threadId: UUID;
  public readonly file: UploadedFileRef | InMemoryFile;
  public readonly createdBy: SourceCreator;

  constructor(params: {
    threadId: UUID;
    file: UploadedFileRef | InMemoryFile;
    createdBy?: SourceCreator;
  }) {
    this.threadId = params.threadId;
    this.file = params.file;
    this.createdBy = params.createdBy ?? SourceCreator.USER;
  }
}
