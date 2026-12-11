import type { UploadSession } from './upload-contracts';
import {
  transferSourceFile,
  type SignUploadRequest,
} from './transfer-source-file';

export interface DirectSourceUploadTarget<TResult> {
  createSession: (file: File, signal: AbortSignal) => Promise<UploadSession>;
  complete: (uploadId: string, signal: AbortSignal) => Promise<TResult>;
  sign: SignUploadRequest;
  abort: (uploadId: string) => Promise<void>;
}

export async function uploadSourceFile<TResult>(
  file: File,
  target: DirectSourceUploadTarget<TResult>,
  signal: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<TResult> {
  let session: UploadSession | undefined;
  try {
    session = await target.createSession(file, signal);
    await transferSourceFile({
      session,
      file,
      signal,
      onProgress,
      sign: target.sign,
    });
    return await target.complete(session.id, signal);
  } catch (error) {
    if (session) {
      try {
        // The upload signal may already be aborted; cleanup needs its own request.
        await target.abort(session.id);
      } catch {
        // Preserve the upload error; abandoned sessions are also swept server-side.
      }
    }
    throw error;
  }
}
