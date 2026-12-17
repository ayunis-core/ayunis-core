import {
  uploadSourceFile as upload,
  type DirectSourceUploadTarget as UploadTarget,
} from '@ayunis/source-upload';
import { sourceUploadsControllerAbort } from '@/shared/api/endpoints';
import { signSourceUpload } from './sign-source-upload';

export type DirectSourceUploadTarget<TResult> = Omit<
  UploadTarget<TResult>,
  'sign' | 'abort'
> &
  Partial<Pick<UploadTarget<TResult>, 'sign' | 'abort'>>;

export function uploadSourceFile<TResult>(
  file: File,
  target: DirectSourceUploadTarget<TResult>,
  signal: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<TResult> {
  return upload(
    file,
    {
      ...target,
      sign: target.sign ?? signSourceUpload,
      abort:
        target.abort ?? ((uploadId) => sourceUploadsControllerAbort(uploadId)),
    },
    signal,
    onProgress,
  );
}
