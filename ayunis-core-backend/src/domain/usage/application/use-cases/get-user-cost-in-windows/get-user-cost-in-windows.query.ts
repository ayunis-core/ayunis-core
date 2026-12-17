import type { UUID } from 'crypto';
import type { CostWindow } from 'src/domain/usage/domain/cost-window';

export class GetUserCostInWindowsQuery {
  constructor(
    public readonly organizationId: UUID,
    public readonly userId: UUID,
    public readonly windows: CostWindow[],
  ) {}
}
