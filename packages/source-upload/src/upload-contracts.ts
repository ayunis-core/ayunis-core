export interface UploadSession {
  readonly id: string;
  readonly multipart: boolean;
  readonly partSizeBytes: number;
}

export type StorageRequest =
  | {
      readonly method: 'PUT' | 'POST' | 'DELETE';
      readonly multipartUploadId?: never;
      readonly partNumber?: never;
    }
  | {
      readonly method: 'PUT';
      readonly multipartUploadId: string;
      readonly partNumber: number;
    }
  | {
      readonly method: 'POST' | 'GET' | 'DELETE';
      readonly multipartUploadId: string;
      readonly partNumber?: never;
    };

export interface UploadOperations<TResult> {
  readonly createUploadSession: (
    file: File,
    signal: AbortSignal,
  ) => Promise<UploadSession>;
  readonly signStorageRequest: (
    uploadSessionId: string,
    request: StorageRequest,
    signal: AbortSignal,
  ) => Promise<{ url: string }>;
  readonly completeUpload: (
    uploadSessionId: string,
    signal: AbortSignal,
  ) => Promise<TResult>;
  readonly abortUploadSession: (uploadSessionId: string) => Promise<void>;
}

export interface SourceUploadSettings {
  readonly parentSignal?: AbortSignal;
  readonly onTransferProgress?: (uploadedFraction: number) => void;
}

export interface SourceUploadOptions<TResult> extends SourceUploadSettings {
  readonly file: File;
  readonly operations: UploadOperations<TResult>;
}

export interface SourceUpload<TResult> {
  start(): Promise<TResult>;
  cancel(): void;
}
