import type { Paginated } from 'src/common/pagination';
import type { UserUsageItem } from 'src/domain/usage/domain/user-usage-item.entity';

export interface UserUsageResult {
  users: Paginated<UserUsageItem>;
  totalCredits: number;
}
