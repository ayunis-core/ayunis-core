import type { UUID } from 'crypto';
import type { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

export class CreateProcessingSourceCommand {
  readonly fileType: string;
  readonly fileName: string;
  /** Pre-assigned id, so a caller can record it before the row exists. */
  readonly id?: UUID;
  readonly storageKey?: string;
  readonly createdBy?: SourceCreator;

  constructor(params: {
    fileType: string;
    fileName: string;
    id?: UUID;
    storageKey?: string;
    createdBy?: SourceCreator;
  }) {
    this.fileType = params.fileType;
    this.fileName = params.fileName;
    this.id = params.id;
    this.storageKey = params.storageKey;
    this.createdBy = params.createdBy;
  }
}
