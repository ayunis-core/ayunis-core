import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedBudgetAlertError } from 'src/iam/budget-alerts/application/budget-alerts.errors';
import { BudgetAlertEvaluator } from 'src/iam/budget-alerts/application/services/budget-alert-evaluator.service';
import { ListUsageBasedSubscriptionOrgIdsUseCase } from 'src/iam/subscriptions/application/use-cases/list-usage-based-subscription-org-ids/list-usage-based-subscription-org-ids.use-case';

/**
 * Evaluates the budget alerts of every org with a usage-based subscription.
 * Only the org listing can reject; the evaluator logs a failed org and moves
 * on to the next.
 */
@Injectable()
export class EvaluateBudgetAlertsForAllOrgsUseCase {
  private readonly logger = new Logger(
    EvaluateBudgetAlertsForAllOrgsUseCase.name,
  );

  constructor(
    private readonly listUsageBasedSubscriptionOrgIdsUseCase: ListUsageBasedSubscriptionOrgIdsUseCase,
    private readonly budgetAlertEvaluator: BudgetAlertEvaluator,
  ) {}

  @HandleUnexpectedErrors(UnexpectedBudgetAlertError)
  async execute(): Promise<void> {
    this.logger.log('execute');
    const orgIds = await this.listUsageBasedSubscriptionOrgIdsUseCase.execute();
    // Sequential on purpose: the sweep is not latency-sensitive, and one org
    // at a time keeps the load on the database and mail transport flat.
    for (const orgId of orgIds) {
      await this.budgetAlertEvaluator.evaluate(orgId);
    }
  }
}
