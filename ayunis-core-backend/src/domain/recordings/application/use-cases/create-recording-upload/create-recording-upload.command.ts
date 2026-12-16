import type { UUID } from 'crypto';

export class CreateRecordingUploadCommand {
  readonly recordingId: UUID;
  readonly fileName: string;
  /** MIME type as declared by the browser; may be empty or generic. */
  readonly mimeType: string;
  readonly fileSize: number;
  /** The first minutes' template; the built-in template's reserved id for it. */
  readonly templateId: UUID;

  constructor(params: {
    recordingId: UUID;
    fileName: string;
    mimeType: string;
    fileSize: number;
    templateId: UUID;
  }) {
    this.recordingId = params.recordingId;
    this.fileName = params.fileName;
    this.mimeType = params.mimeType;
    this.fileSize = params.fileSize;
    this.templateId = params.templateId;
  }
}
