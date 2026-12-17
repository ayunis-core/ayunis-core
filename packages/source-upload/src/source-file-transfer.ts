import Uppy, { type Body, type Meta } from '@uppy/core';
import AwsS3, { type AwsS3MultipartOptions } from '@uppy/aws-s3';
import { SourceUploadTransferError } from './source-upload-transfer-error';
import type { StorageRequest, UploadSession } from './upload-contracts';
import { getSignedStorageUrl } from './upload-validation';

interface TransferOptions {
  readonly file: File;
  readonly session: UploadSession;
  readonly signal: AbortSignal;
  readonly onTransferProgress?: (uploadedFraction: number) => void;
  readonly sign: (request: StorageRequest) => Promise<{ url: string }>;
}

type UppySigningRequest = Parameters<
  Extract<
    AwsS3MultipartOptions<Meta, Body>,
    { signRequest: unknown }
  >['signRequest']
>[0];

function toStorageRequest(request: UppySigningRequest): StorageRequest {
  if ('partNumber' in request) {
    return {
      method: request.method,
      multipartUploadId: request.uploadId,
      partNumber: request.partNumber,
    };
  }
  if ('uploadId' in request) {
    return { method: request.method, multipartUploadId: request.uploadId };
  }

  return { method: request.method };
}

export class SourceFileTransfer {
  private signingFailure?: { cause: unknown };
  private transferError: unknown;
  private uploadedFraction = 0;

  constructor(private readonly options: TransferOptions) {}

  async run(): Promise<void> {
    const { file, signal } = this.options;
    signal.throwIfAborted();

    const uppy = new Uppy({
      autoProceed: false,
      allowMultipleUploadBatches: false,
      restrictions: { maxNumberOfFiles: 1 },
    });
    const cancelTransfer = () => uppy.cancelAll();
    let transferred = false;

    try {
      this.configure(uppy);
      signal.addEventListener('abort', cancelTransfer, { once: true });

      uppy.addFile({ name: file.name, type: file.type, data: file });
      const result = await uppy.upload();
      transferred = result?.successful?.length === 1;
    } catch (error) {
      this.transferError = error;
    } finally {
      signal.removeEventListener('abort', cancelTransfer);
      uppy.destroy();
    }

    signal.throwIfAborted();
    if (!transferred) {
      const cause = this.transferError;
      if (cause instanceof Error && cause.name === 'AbortError') throw cause;
      if (this.signingFailure) throw this.signingFailure.cause;
      throw new SourceUploadTransferError(cause);
    }

    this.reportProgress(1);
  }

  private configure(uppy: Uppy): void {
    const { session } = this.options;
    uppy.use(AwsS3, {
      shouldUseMultipart: session.multipart,
      getChunkSize: () => session.partSizeBytes,
      // The API chooses the storage key when signing the request.
      generateObjectKey: () => session.id,
      signRequest: (request) => this.signRequest(request),
    });

    uppy.on('upload-error', (_file, error) => {
      this.transferError = error;
    });

    uppy.on('upload-progress', (_file, progress) => {
      if (!progress.bytesTotal) return;

      const fraction = progress.bytesUploaded / progress.bytesTotal;
      if (fraction < 1) this.reportProgress(fraction);
    });
  }

  private async signRequest(request: UppySigningRequest) {
    try {
      const response = await this.options.sign(toStorageRequest(request));

      return { url: getSignedStorageUrl(response) };
    } catch (error) {
      // Uppy can wrap signing failures and lose the API error code.
      this.signingFailure ??= { cause: error };
      throw error;
    }
  }

  private reportProgress(fraction: number): void {
    if (fraction <= this.uploadedFraction) return;

    this.uploadedFraction = fraction;
    this.options.onTransferProgress?.(fraction);
  }
}
