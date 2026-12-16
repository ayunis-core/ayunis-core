export const DOCUMENT_PROCESSING_QUEUE = 'document-processing';

// BullMQ picks jobs without a priority (chat uploads) before any with one.
export const BACKGROUND_JOB_PRIORITY = 1;
