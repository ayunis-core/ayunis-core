export {
  ChatAttachments,
  type ChatIntegrationAttachment,
  type ChatKnowledgeAttachment,
  type ChatSourceAttachment,
} from '@/features/chat-attachments/ui/ChatAttachments.tsx';
export {
  ACCEPTED_AUDIO_PICKER_TYPES,
  ACCEPTED_DOCUMENT_EXTENSIONS,
  ACCEPTED_FILE_PICKER_TYPES,
  FILE_SIZE_MIB,
  MAX_PDF_FILE_SIZE_BYTES,
  MAX_SOURCE_FILE_SIZE_BYTES,
  isAudioFileName,
  oversizedDocumentLimit,
} from '@/features/chat-attachments/lib/document-upload-policy.ts';
export {
  MAX_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_MIB,
  MAX_TOTAL_IMAGE_SIZE_BYTES,
  MAX_TOTAL_IMAGE_SIZE_MIB,
} from '@/features/chat-attachments/lib/image-upload-policy.ts';
export { getSourceProcessingErrorReason } from '@/features/chat-attachments/lib/source-processing-error.ts';
export { useComposerAttachmentSelection } from '@/features/chat-attachments/lib/use-composer-attachment-selection.ts';
export { useImagePaste } from '@/features/chat-attachments/lib/use-image-paste.ts';
export { usePendingImages } from '@/features/chat-attachments/lib/use-pending-images.ts';
export {
  type NewChatSourceFile,
  type NewChatSourceStatus,
  useNewChatSources,
} from '@/features/chat-attachments/model/use-new-chat-sources.ts';
export { PendingImageThumbnail } from '@/features/chat-attachments/ui/PendingImageThumbnail.tsx';
