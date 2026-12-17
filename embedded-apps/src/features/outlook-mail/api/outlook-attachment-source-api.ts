import {
  sourceUploadsControllerAbort,
  threadSourcesControllerCompleteUpload,
  threadSourcesControllerCreateUpload,
  threadSourcesControllerGetThreadSources,
} from '@/shared/api/endpoints';
import { signSourceUpload } from '@/shared/api/source-upload/sign-source-upload';
import type { AttachmentSourceApi } from '@/features/outlook-mail/tools/outlook-tools/index';

/** The thread source endpoints an Outlook attachment is uploaded through. */
export const outlookAttachmentSourceApi: AttachmentSourceApi = {
  createUpload: (threadId, file, signal) =>
    threadSourcesControllerCreateUpload(
      threadId,
      { fileName: file.name, mimeType: file.type, fileSize: file.size },
      { signal },
    ),
  completeUpload: (threadId, uploadSessionId, signal) =>
    threadSourcesControllerCompleteUpload(threadId, uploadSessionId, {
      signal,
    }),
  signUpload: signSourceUpload,
  abortUpload: (uploadId) => sourceUploadsControllerAbort(uploadId),
  listSources: (threadId) => threadSourcesControllerGetThreadSources(threadId),
};
