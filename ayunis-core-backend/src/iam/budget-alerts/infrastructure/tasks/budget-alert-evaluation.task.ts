import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { checkIn } from '@appsignal/nodejs';

import { EvaluateBudgetAlertsForAllOrgsUseCase } from 'src/iam/budget-alerts/application/use-cases/evaluate-budget-alerts-for-all-orgs/evaluate-budget-alerts-for-all-orgs.use-case';

/**
 * Daily safety net behind the event-driven evaluation (BudgetAlertsListener).
 * Evaluation is normally triggered by token consumption, but an org whose
 * budget is fully exhausted stops producing usage events — so a crossing
 * that could not be delivered at the time (e.g. the org had no admins) or
 * that arose without activity (budget lowered mid-month) would otherwise
 * never be alerted. The sent-notification markers make re-evaluation
 * idempotent.
 */
@Injectable()
export class BudgetAlertEvaluationTask {
  private readonly logger = new Logger(BudgetAlertEvaluationTask.name);

  constructor(
    private readonly evaluateBudgetAlertsForAllOrgsUseCase: EvaluateBudgetAlertsForAllOrgsUseCase,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_7AM)
  async handleDailyEvaluation(): Promise<void> {
    this.logger.log('Running daily budget alert evaluation sweep');
    try {
      await checkIn.cron('budget_alert_evaluation', () =>
        this.evaluateBudgetAlertsForAllOrgsUseCase.execute(),
      );
    } catch (error) {
      this.logger.error(
        { err: error as Error },
        'Daily budget alert evaluation sweep failed',
      );
    }
  }
}
