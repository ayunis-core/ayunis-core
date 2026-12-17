import {
  createSourceUpload as createUpload,
  type SourceUploadSettings,
  type UploadOperations,
} from '@ayunis/source-upload';
import { sourceUploadsControllerAbort } from '@/shared/api/endpoints';
import { signSourceUpload } from './sign-source-upload';

export type UploadTargetOperations<TResult> = Pick<
  UploadOperations<TResult>,
  'createUploadSession' | 'completeUpload'
> &
  Partial<
    Pick<UploadOperations<TResult>, 'signStorageRequest' | 'abortUploadSession'>
  >;

export function createSourceUpload<TResult>(
  file: File,
  operations: UploadTargetOperations<TResult>,
  settings?: SourceUploadSettings,
) {
  return createUpload({
    ...settings,
    file,
    operations: {
      ...operations,
      signStorageRequest: operations.signStorageRequest ?? signSourceUpload,
      abortUploadSession:
        operations.abortUploadSession ??
        ((uploadSessionId) => sourceUploadsControllerAbort(uploadSessionId)),
    },
  });
}
