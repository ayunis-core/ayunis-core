import type { UUID } from 'crypto';
import type { BudgetTarget } from 'src/iam/budget-alerts/application/util/budget-alert-crossing.util';

export class ProcessBudgetAlertCrossingsQuery {
  constructor(
    public readonly orgId: UUID,
    public readonly periodStart: Date,
    public readonly targets: BudgetTarget[],
  ) {}
}
