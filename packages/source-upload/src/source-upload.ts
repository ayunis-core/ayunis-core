import { SourceFileTransfer } from './source-file-transfer';
import type { SourceUpload, SourceUploadOptions } from './upload-contracts';
import { getUploadSessionId } from './upload-validation';

export function createSourceUpload<TResult>(
  options: SourceUploadOptions<TResult>,
): SourceUpload<TResult> {
  return new SourceUploadAttempt(options);
}

class SourceUploadAttempt<TResult> implements SourceUpload<TResult> {
  private readonly controller = new AbortController();
  private result?: Promise<TResult>;

  constructor(private readonly options: SourceUploadOptions<TResult>) {}

  readonly start = (): Promise<TResult> => {
    this.result ??= Promise.resolve().then(() => this.run());
    return this.result;
  };

  readonly cancel = (): void => {
    this.controller.abort();
  };

  private async run(): Promise<TResult> {
    const { parentSignal } = this.options;

    parentSignal?.addEventListener('abort', this.cancel, { once: true });
    if (parentSignal?.aborted) this.cancel();

    try {
      return await this.upload();
    } finally {
      parentSignal?.removeEventListener('abort', this.cancel);
    }
  }

  private async upload(): Promise<TResult> {
    const { file, operations, onTransferProgress } = this.options;
    const { signal } = this.controller;
    let uploadSessionId: string | undefined;

    try {
      signal.throwIfAborted();
      const session = await operations.createUploadSession(file, signal);
      const sessionId = getUploadSessionId(session);
      uploadSessionId = sessionId;
      signal.throwIfAborted();

      const transfer = new SourceFileTransfer({
        file,
        session,
        signal,
        onTransferProgress,
        sign: (request) =>
          operations.signStorageRequest(sessionId, request, signal),
      });
      await transfer.run();
      signal.throwIfAborted();

      return await operations.completeUpload(sessionId, signal);
    } catch (error) {
      const failure = signal.aborted
        ? new DOMException('Upload aborted', 'AbortError')
        : error;
      if (uploadSessionId !== undefined) {
        await this.discardSession(uploadSessionId);
      }

      throw failure;
    }
  }

  private async discardSession(uploadSessionId: string): Promise<void> {
    try {
      await this.options.operations.abortUploadSession(uploadSessionId);
    } catch {
      // Preserve the original failure. Core also expires abandoned sessions.
    }
  }
}
