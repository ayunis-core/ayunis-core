import {
  uploadSourceFile as upload,
  type DirectSourceUploadTarget as UploadTarget,
} from '@ayunis/api-transport/uploads';
import {
  sourceUploadsControllerAbort,
  sourceUploadsControllerSign,
} from '@/shared/api/endpoints';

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
      sign: target.sign ?? sourceUploadsControllerSign,
      abort: target.abort ?? sourceUploadsControllerAbort,
    },
    signal,
    onProgress,
  );
}
