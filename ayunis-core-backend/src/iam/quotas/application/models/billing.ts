import type { UUID } from 'crypto';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import type { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

/**
 * Who pays for a paid call: the organization, whom its usage is attributed
 * to and its product category. Passed explicitly by the code that starts
 * the work; a missing user is never turned into the organization.
 */
export interface Billing {
  organizationId: UUID;
  attribution: Attribution;
  category: UsageCategory;
}
