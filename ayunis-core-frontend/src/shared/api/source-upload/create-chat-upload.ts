import {
  threadSourcesControllerCompleteUpload,
  threadSourcesControllerCreateUpload,
} from '@/shared/api/endpoints';
import type { SourceUploadSettings } from '@ayunis/source-upload';
import { createSourceUpload } from './create-source-upload';

export function createChatUpload(
  threadId: string,
  file: File,
  settings?: SourceUploadSettings,
) {
  return createSourceUpload(
    file,
    {
      createUploadSession: (file, signal) =>
        threadSourcesControllerCreateUpload(
          threadId,
          { fileName: file.name, mimeType: file.type, fileSize: file.size },
          { signal },
        ),
      completeUpload: (uploadSessionId, signal) =>
        threadSourcesControllerCompleteUpload(threadId, uploadSessionId, {
          signal,
        }),
    },
    settings,
  );
}
