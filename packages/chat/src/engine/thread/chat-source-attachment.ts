import type {
  FileSourceResponseDtoFileType,
  SourceProcessingErrorCode,
  SourceResponseDtoCreatedBy,
  SourceResponseDtoStatus,
  SourceResponseDtoType,
} from '@ayunis/api-client/schemas';

/** A file of the chat as its composer shows it, also while uploading. */
export interface ChatSourceAttachment {
  readonly id: string;
  readonly name: string;
  readonly type: SourceResponseDtoType;
  readonly fileType?: FileSourceResponseDtoFileType;
  readonly createdBy?: SourceResponseDtoCreatedBy;
  readonly status?: SourceResponseDtoStatus;
  readonly processingErrorCode?: SourceProcessingErrorCode;
  /** Set while the file is still being transferred to storage, from 0 to 1. */
  readonly uploadProgress?: number;
}
