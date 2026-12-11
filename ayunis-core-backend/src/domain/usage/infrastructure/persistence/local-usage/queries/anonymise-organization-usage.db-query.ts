import type { EntityManager } from 'typeorm';
import type { UUID } from 'crypto';
import { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';

export async function anonymiseOrganizationUsage(
  manager: EntityManager,
  organizationId: UUID,
  anonymousOrganizationId: UUID,
): Promise<number> {
  const result = await manager
    .createQueryBuilder()
    .update(UsageRecord)
    .set({
      organizationId: null,
      anonymousOrganizationId,
      id: () => 'gen_random_uuid()',
      requestId: () => 'gen_random_uuid()',
      userId: null,
      apiKeyId: null,
      // An update timestamp would record when the organization was deleted.
      updatedAt: () => '"updatedAt"',
    })
    .where('organizationId = :organizationId', { organizationId })
    .execute();
  return result.affected ?? 0;
}
