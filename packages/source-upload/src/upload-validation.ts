import { SourceUploadTransferError } from './source-upload-transfer-error';

export function getUploadSessionId(
  response: { id?: unknown } | null | undefined,
): string {
  const id = response?.id;
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new TypeError('Upload session must return a non-empty ID');
  }
  return id;
}

export function getSignedStorageUrl(
  response: { url?: unknown } | null | undefined,
): string {
  const url = response?.url;
  try {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      new URL(url);
      return url;
    }
  } catch (cause) {
    throw new SourceUploadTransferError(cause);
  }

  throw new SourceUploadTransferError(
    new TypeError('Signing must return an absolute HTTP or HTTPS URL'),
  );
}
