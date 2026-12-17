import type { SignUploadRequest } from '@ayunis/source-upload';
import { sourceUploadsControllerSign } from '@/shared/api/endpoints';

export const signSourceUpload: SignUploadRequest = (uploadId, body, signal) =>
  sourceUploadsControllerSign(uploadId, body, { signal });
