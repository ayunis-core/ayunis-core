import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

/** Meeting recordings are billed as recordings, every other upload as document processing. */
export function usageCategoryOf(document: {
  keepTranscriptSegments?: boolean;
}): UsageCategory {
  return document.keepTranscriptSegments
    ? UsageCategory.RECORDINGS
    : UsageCategory.DOCUMENT_PROCESSING;
}
