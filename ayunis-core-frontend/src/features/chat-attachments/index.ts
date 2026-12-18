export {
  ChatAttachments,
  type ChatIntegrationAttachment,
  type ChatKnowledgeAttachment,
  type ChatSourceAttachment,
} from '@/features/chat-attachments/ui/ChatAttachments';
export {
  ACCEPTED_AUDIO_PICKER_TYPES,
  ACCEPTED_DOCUMENT_EXTENSIONS,
  ACCEPTED_FILE_PICKER_TYPES,
  FILE_SIZE_MIB,
  MAX_PDF_FILE_SIZE_BYTES,
  MAX_SOURCE_FILE_SIZE_BYTES,
  isAudioFileName,
  oversizedDocumentLimit,
} from '@/shared/lib/source-upload/document-upload-policy';
export {
  MAX_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_MIB,
  MAX_TOTAL_IMAGE_SIZE_BYTES,
  MAX_TOTAL_IMAGE_SIZE_MIB,
} from '@/shared/lib/source-upload/image-upload-policy';
export { getSourceProcessingErrorReason } from '@/shared/lib/source-upload/source-processing-error';
export { useComposerAttachmentSelection } from '@/features/chat-attachments/lib/use-composer-attachment-selection';
export { useImagePaste } from '@/features/chat-attachments/lib/use-image-paste';
export { usePendingImages } from '@/features/chat-attachments/lib/use-pending-images';
export {
  type NewChatSourceFile,
  type NewChatSourceStatus,
  useNewChatSources,
} from '@/features/chat-attachments/model/use-new-chat-sources';
export { PendingImageThumbnail } from '@/features/chat-attachments/ui/PendingImageThumbnail';
