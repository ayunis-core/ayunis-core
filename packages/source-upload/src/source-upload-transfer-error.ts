export class SourceUploadTransferError extends Error {
  constructor(cause: unknown) {
    super('File transfer failed', { cause });
    this.name = 'SourceUploadTransferError';
  }
}
