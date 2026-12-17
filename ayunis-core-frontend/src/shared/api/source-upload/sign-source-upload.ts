import type { UploadOperations } from '@ayunis/source-upload';
import { sourceUploadsControllerSign } from '@/shared/api/endpoints';

export const signSourceUpload: UploadOperations<unknown>['signStorageRequest'] =
  (uploadSessionId, { method, multipartUploadId, partNumber }, signal) =>
    sourceUploadsControllerSign(
      uploadSessionId,
      { method, uploadId: multipartUploadId, partNumber },
      { signal },
    );
