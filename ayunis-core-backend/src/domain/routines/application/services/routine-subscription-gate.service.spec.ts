import { Test } from '@nestjs/testing';
import { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { TrialStanding } from 'src/iam/trials/application/models/trial-standing';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { RoutineSubscriptionRequiredError } from 'src/domain/routines/application/routines.errors';
import { TEST_ORG_ID } from 'src/domain/routines/application/testing/routine.fixtures';
import { RoutineSubscriptionGate } from './routine-subscription-gate.service';

describe('RoutineSubscriptionGate', () => {
  let gate: RoutineSubscriptionGate;
  const hasActiveSubscription = { execute: jest.fn() };
  const getTrialStanding = { execute: jest.fn() };

  const standing = (creditsUsed: number, endedBySubscription = false) =>
    new TrialStanding(
      new Trial({ orgId: TEST_ORG_ID, creditAllowance: 1_000 }),
      creditsUsed,
      endedBySubscription,
    );

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        RoutineSubscriptionGate,
        {
          provide: HasActiveSubscriptionUseCase,
          useValue: hasActiveSubscription,
        },
        { provide: GetTrialStandingUseCase, useValue: getTrialStanding },
      ],
    }).compile();
    gate = module.get(RoutineSubscriptionGate);
  });

  it('admits an organization with an active subscription without reading the trial', async () => {
    hasActiveSubscription.execute.mockResolvedValue({
      hasActiveSubscription: true,
    });

    await gate.admit(TEST_ORG_ID);

    expect(getTrialStanding.execute).not.toHaveBeenCalled();
  });

  it('admits an organization whose trial has credits remaining', async () => {
    hasActiveSubscription.execute.mockResolvedValue({
      hasActiveSubscription: false,
    });
    getTrialStanding.execute.mockResolvedValue(standing(999.5));

    await expect(gate.admit(TEST_ORG_ID)).resolves.toBeUndefined();
  });

  it('rejects an organization whose trial credits are used up', async () => {
    hasActiveSubscription.execute.mockResolvedValue({
      hasActiveSubscription: false,
    });
    getTrialStanding.execute.mockResolvedValue(standing(1_000));

    await expect(gate.admit(TEST_ORG_ID)).rejects.toThrow(
      RoutineSubscriptionRequiredError,
    );
  });

  it('rejects an organization whose trial a since-ended subscription ended', async () => {
    hasActiveSubscription.execute.mockResolvedValue({
      hasActiveSubscription: false,
    });
    getTrialStanding.execute.mockResolvedValue(standing(0, true));

    await expect(gate.admit(TEST_ORG_ID)).rejects.toThrow(
      RoutineSubscriptionRequiredError,
    );
  });

  it('rejects an organization with neither subscription nor trial', async () => {
    hasActiveSubscription.execute.mockResolvedValue({
      hasActiveSubscription: false,
    });
    getTrialStanding.execute.mockResolvedValue(null);

    await expect(gate.admit(TEST_ORG_ID)).rejects.toThrow(
      RoutineSubscriptionRequiredError,
    );
  });
});
