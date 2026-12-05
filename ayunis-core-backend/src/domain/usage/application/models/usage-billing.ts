import type { UUID } from 'crypto';
import type { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import type { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';

/**
 * Whom the paid calls of a piece of work are billed to: the organization
 * that pays, whom the usage is attributed to and its product category.
 * Passed explicitly by the code that starts the work.
 */
export interface UsageBilling {
  organizationId: UUID;
  attribution: Attribution;
  category: UsageCategory;
}
