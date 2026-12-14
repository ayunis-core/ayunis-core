import { checkIn } from '@appsignal/nodejs';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { EvaluateBudgetAlertsForAllOrgsUseCase } from 'src/iam/budget-alerts/application/use-cases/evaluate-budget-alerts-for-all-orgs/evaluate-budget-alerts-for-all-orgs.use-case';
import { BudgetAlertEvaluationTask } from './budget-alert-evaluation.task';

jest.mock('@appsignal/nodejs', () => ({
  checkIn: {
    cron: jest.fn(),
  },
}));

const cronMock = jest.mocked(checkIn.cron);

describe('BudgetAlertEvaluationTask', () => {
  let task: BudgetAlertEvaluationTask;
  let evaluateAll: { execute: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    cronMock.mockImplementation((_identifier, callback) => callback());
    evaluateAll = { execute: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BudgetAlertEvaluationTask,
        {
          provide: EvaluateBudgetAlertsForAllOrgsUseCase,
          useValue: evaluateAll,
        },
      ],
    }).compile();

    task = module.get(BudgetAlertEvaluationTask);
  });

  it('runs the sweep inside the budget_alert_evaluation check-in', async () => {
    await task.handleDailyEvaluation();

    expect(cronMock).toHaveBeenCalledWith(
      'budget_alert_evaluation',
      expect.any(Function),
    );
    expect(evaluateAll.execute).toHaveBeenCalledTimes(1);
  });

  it('keeps sweep failures rejected inside the monitor but catches them outside', async () => {
    const failure = new Error('db down');
    evaluateAll.execute.mockRejectedValue(failure);

    await expect(task.handleDailyEvaluation()).resolves.toBeUndefined();

    await expect(cronMock.mock.results[0].value).rejects.toBe(failure);
  });
});
