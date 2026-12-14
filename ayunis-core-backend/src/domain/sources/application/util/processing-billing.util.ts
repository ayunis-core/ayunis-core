import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

/** Meeting recordings are billed as recordings, every other upload as document processing. */
export function processingBillingOf(
  { orgId, keepTranscriptSegments }: DocumentToProcess,
  attribution: Attribution | null,
): Billing | undefined {
  if (!attribution) return undefined;
  return {
    organizationId: orgId,
    attribution,
    category: keepTranscriptSegments
      ? UsageCategory.RECORDINGS
      : UsageCategory.DOCUMENT_PROCESSING,
  };
}
