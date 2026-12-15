import type { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

export class StartDocumentProcessingCommand {
  readonly fileData: Buffer;
  readonly fileName: string;
  readonly fileType: string;
  readonly createdBy?: SourceCreator;

  constructor(params: {
    fileData: Buffer;
    fileName: string;
    fileType: string;
    createdBy?: SourceCreator;
  }) {
    this.fileData = params.fileData;
    this.fileName = params.fileName;
    this.fileType = params.fileType;
    this.createdBy = params.createdBy;
  }
}
