import type { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

export class StartDocumentProcessingCommand {
  readonly fileData: Buffer;
  readonly fileName: string;
  readonly fileType: string;
  /** Interactive when a user waits for the file in a chat. */
  readonly priority: OcrPriority;

  constructor(params: {
    fileData: Buffer;
    fileName: string;
    fileType: string;
    priority: OcrPriority;
  }) {
    this.fileData = params.fileData;
    this.fileName = params.fileName;
    this.fileType = params.fileType;
    this.priority = params.priority;
  }
}
