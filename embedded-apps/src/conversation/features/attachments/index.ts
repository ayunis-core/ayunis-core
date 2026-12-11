export {
  ChatAttachments,
  type ChatIntegrationAttachment,
  type ChatKnowledgeAttachment,
  type ChatSourceAttachment,
} from '@/conversation/features/attachments/ui/ChatAttachments.tsx';
export {
  ACCEPTED_AUDIO_PICKER_TYPES,
  ACCEPTED_DOCUMENT_EXTENSIONS,
  ACCEPTED_FILE_PICKER_TYPES,
  FILE_SIZE_MIB,
  MAX_PDF_FILE_SIZE_BYTES,
  MAX_SOURCE_FILE_SIZE_BYTES,
  isAudioFileName,
  oversizedDocumentLimit,
} from '@/conversation/features/attachments/lib/document-upload-policy.ts';
export {
  MAX_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_MIB,
  MAX_TOTAL_IMAGE_SIZE_BYTES,
  MAX_TOTAL_IMAGE_SIZE_MIB,
} from '@/conversation/features/attachments/lib/image-upload-policy.ts';
export { getSourceProcessingErrorReason } from '@/conversation/features/attachments/lib/source-processing-error.ts';
export { useComposerAttachmentSelection } from '@/conversation/features/attachments/lib/use-composer-attachment-selection.ts';
export { useImagePaste } from '@/conversation/features/attachments/lib/use-image-paste.ts';
export { usePendingImages } from '@/conversation/features/attachments/lib/use-pending-images.ts';
export {
  type NewChatSourceFile,
  type NewChatSourceStatus,
  useNewChatSources,
} from '@/conversation/features/attachments/model/use-new-chat-sources.ts';
export { PendingImageThumbnail } from '@/conversation/features/attachments/ui/PendingImageThumbnail.tsx';
