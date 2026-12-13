import type { Org } from 'src/iam/orgs/domain/org.entity';
import type { UUID } from 'crypto';
import type { Paginated } from 'src/common/pagination/paginated.entity';
import type {
  OrgLifecycleCounts,
  OrgLifecycleStatus,
} from 'src/iam/orgs/application/models/org-lifecycle-status.model';
import type { Sort } from 'src/common/sorting/sort';
import type { OrgsSortField } from 'src/iam/orgs/domain/orgs-sort-field.enum';

export interface OrgsPagination {
  limit: number;
  offset: number;
}

export interface OrgsFilters {
  search?: string;
  lifecycle?: OrgLifecycleStatus | 'all';
}

export abstract class OrgsRepository {
  abstract findById(id: UUID, lockForLifecycle?: boolean): Promise<Org>;
  abstract findByUserId(userId: UUID): Promise<Org>;
  abstract findAllIds(): Promise<UUID[]>;
  abstract findAllForSuperAdmin(
    pagination: OrgsPagination,
    filters: OrgsFilters,
    sort: Sort<OrgsSortField>,
  ): Promise<Paginated<Org>>;
  abstract countByLifecycleStatus(search?: string): Promise<OrgLifecycleCounts>;
  abstract findLifecycleStatuses(
    orgIds: UUID[],
  ): Promise<Map<UUID, OrgLifecycleStatus>>;
  abstract create(org: Org): Promise<Org>;
  abstract updateName(id: UUID, name: string): Promise<Org>;
  abstract updateUsageVisibility(
    id: UUID,
    hideIndividualUsage: boolean,
  ): Promise<Org>;
  /** Marks the setup completed unless it already is; false when it was. */
  abstract markSetupCompleted(id: UUID): Promise<boolean>;
  abstract updateArchived(id: UUID, archived: boolean): Promise<Org>;
  abstract lockForLifecycleMutation(id: UUID): Promise<void>;
  abstract delete(id: UUID, confirmationName?: string): Promise<void>;
}
