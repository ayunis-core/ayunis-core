import type {
  UploadSignRequestBody,
  SignedUploadUrl,
  UploadSession,
} from './upload-contracts';
import Uppy from '@uppy/core';
import AwsS3 from '@uppy/aws-s3';
/** Signs one object-storage request using the owning frontend’s credentials. */
export type SignUploadRequest = (
  uploadId: string,
  body: UploadSignRequestBody,
  signal?: AbortSignal,
) => Promise<SignedUploadUrl>;

export interface TransferSourceFileOptions {
  session: UploadSession;
  file: File;
  /** Fraction of bytes stored so far, 0..1. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
  sign: SignUploadRequest;
}

/** The S3 request Uppy wants signed, as its `signRequest` hook receives it. */
export interface UploadRequestToSign {
  method: UploadSignRequestBody['method'];
  uploadId?: string;
  partNumber?: number;
}

export function toSignRequestBody(
  request: UploadRequestToSign,
): UploadSignRequestBody {
  return {
    method: request.method,
    uploadId: request.uploadId,
    partNumber: request.partNumber,
  };
}

/**
 * Transfers `file` straight to object storage under the upload session the
 * API reserved for it. Every storage request is signed by the API on demand,
 * so an expired URL is simply re-signed on retry; Uppy handles multipart
 * parts, retries and cancellation.
 */
export async function transferSourceFile({
  session,
  file,
  onProgress,
  signal,
  sign,
}: TransferSourceFileOptions): Promise<void> {
  // An already-aborted signal never fires its listener, so a sibling that was
  // cancelled while its session was being reserved must not start the transfer.
  if (signal?.aborted) throw new DOMException('Upload aborted', 'AbortError');
  const { uppy, getSignFailure } = configureUploader(session, sign, signal);
  let failure: unknown;
  uppy.on('upload-error', (_file, error) => {
    failure = error;
  });
  uppy.on('upload-progress', (_file, progress) => {
    if (progress.bytesTotal) {
      onProgress?.(progress.bytesUploaded / progress.bytesTotal);
    }
  });
  const cancel = () => uppy.cancelAll();
  signal?.addEventListener('abort', cancel);

  try {
    uppy.addFile({ name: file.name, type: file.type, data: file });
    const result = await uppy.upload();
    assertUploaded(
      result?.successful?.length,
      signal,
      () => getSignFailure() ?? failure,
    );
    onProgress?.(1);
  } finally {
    signal?.removeEventListener('abort', cancel);
    uppy.destroy();
  }
}

function assertUploaded(
  successful: number | undefined,
  signal: AbortSignal | undefined,
  failure: () => unknown,
): void {
  if (signal?.aborted) throw new DOMException('Upload aborted', 'AbortError');
  if (successful === 1) return;
  const cause = failure();
  throw cause instanceof Error ? cause : new Error('File transfer failed');
}

function configureUploader(
  session: UploadSession,
  sign: SignUploadRequest,
  signal?: AbortSignal,
) {
  const uppy = new Uppy({
    autoProceed: false,
    allowMultipleUploadBatches: false,
    restrictions: { maxNumberOfFiles: 1 },
  });
  // Uppy rewraps any error whose `request` is an XMLHttpRequest as an S3
  // response error, which strips the API's error code from a failed sign
  // call in the browser; the original is kept here and thrown instead.
  let signFailure: unknown;
  uppy.use(AwsS3, {
    shouldUseMultipart: session.multipart,
    getChunkSize: () => session.partSizeBytes,
    // The key is server-chosen; the session id only identifies the upload.
    generateObjectKey: () => session.id,
    signRequest: async (request) => {
      try {
        const { url } = await sign(
          session.id,
          toSignRequestBody(request),
          signal,
        );
        return { url };
      } catch (error) {
        signFailure ??= error;
        throw error;
      }
    },
  });

  return { uppy, getSignFailure: () => signFailure };
}
