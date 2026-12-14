import type { UUID } from 'crypto';
import type { BudgetAlertEvaluator } from 'src/iam/budget-alerts/application/services/budget-alert-evaluator.service';
import type { ListUsageBasedSubscriptionOrgIdsUseCase } from 'src/iam/subscriptions/application/use-cases/list-usage-based-subscription-org-ids/list-usage-based-subscription-org-ids.use-case';
import { EvaluateBudgetAlertsForAllOrgsUseCase } from './evaluate-budget-alerts-for-all-orgs.use-case';

describe('EvaluateBudgetAlertsForAllOrgsUseCase', () => {
  let useCase: EvaluateBudgetAlertsForAllOrgsUseCase;
  let listOrgIds: { execute: jest.Mock };
  let evaluator: { evaluate: jest.Mock };

  const orgA = '11111111-1111-1111-1111-111111111111' as UUID;
  const orgB = '22222222-2222-2222-2222-222222222222' as UUID;

  beforeEach(() => {
    listOrgIds = { execute: jest.fn().mockResolvedValue([orgA, orgB]) };
    evaluator = { evaluate: jest.fn().mockResolvedValue(undefined) };
    useCase = new EvaluateBudgetAlertsForAllOrgsUseCase(
      listOrgIds as unknown as ListUsageBasedSubscriptionOrgIdsUseCase,
      evaluator as unknown as BudgetAlertEvaluator,
    );
  });

  it('evaluates every org with an active usage-based subscription', async () => {
    await useCase.execute();

    expect(evaluator.evaluate).toHaveBeenCalledTimes(2);
    expect(evaluator.evaluate).toHaveBeenNthCalledWith(1, orgA);
    expect(evaluator.evaluate).toHaveBeenNthCalledWith(2, orgB);
  });

  it('evaluates nothing when no org has a usage-based subscription', async () => {
    listOrgIds.execute.mockResolvedValue([]);

    await useCase.execute();

    expect(evaluator.evaluate).not.toHaveBeenCalled();
  });
});
