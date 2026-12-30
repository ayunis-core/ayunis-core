import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { usageCategoryOf } from 'src/domain/sources/domain/source-usage-category';

export function processingBillingOf(
  document: DocumentToProcess,
  attribution: Attribution | null,
): Billing | undefined {
  if (!attribution) return undefined;
  return {
    organizationId: document.orgId,
    attribution,
    category: usageCategoryOf(document),
  };
}
