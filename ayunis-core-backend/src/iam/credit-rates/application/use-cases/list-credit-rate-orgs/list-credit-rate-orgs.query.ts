import type { UUID } from 'crypto';
import type { PaginatedQueryParams } from 'src/common/pagination/paginated.query';
import { PaginatedQuery } from 'src/common/pagination/paginated.query';

const DEFAULT_LIMIT = 50;

export class ListCreditRateOrgsQuery extends PaginatedQuery {
  constructor(
    public readonly creditRateId: UUID,
    pagination?: Partial<PaginatedQueryParams>,
  ) {
    super({
      limit: pagination?.limit ?? DEFAULT_LIMIT,
      offset: pagination?.offset ?? 0,
    });
  }
}
