import { randomUUID } from 'crypto';
import { NoActiveSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import type { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { TrialStanding } from 'src/iam/trials/application/models/trial-standing.model';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';
import type { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { TrialCreditGuardService } from './trial-credit-guard.service';

const orgId = randomUUID();

function guardFor(params: {
  activeSubscription?: SubscriptionType | 'self-hosted';
  standing?: TrialStanding | null;
}) {
  const active = params.activeSubscription;
  return new TrialCreditGuardService(
    {
      execute: async () => ({
        hasActiveSubscription: active !== undefined,
        subscriptionType: active === 'self-hosted' ? null : (active ?? null),
      }),
    } as unknown as HasActiveSubscriptionUseCase,
    {
      execute: async () => params.standing ?? null,
    } as unknown as GetTrialStandingUseCase,
  );
}

const standing = (creditsUsed: number, endedBySubscription = false) =>
  new TrialStanding(
    new Trial({ orgId, creditAllowance: 15_000_000 }),
    creditsUsed,
    endedBySubscription,
  );

describe('TrialCreditGuardService', () => {
  it.each([
    ['an active seat-based subscription', SubscriptionType.SEAT_BASED],
    ['a self-hosted instance', 'self-hosted' as const],
  ])(
    'admits paid calls without a credit limit for %s, even with an exhausted trial',
    async (_, activeSubscription) => {
      await expect(
        guardFor({
          activeSubscription,
          standing: standing(20_000_000),
        }).ensureSubscribedOrTrialCreditsLeft(orgId),
      ).resolves.toBeUndefined();
    },
  );

  it('admits a paid call while the trial has credits remaining', async () => {
    await expect(
      guardFor({
        standing: standing(14_999_999.5),
      }).ensureSubscribedOrTrialCreditsLeft(orgId),
    ).resolves.toBeUndefined();
  });

  it('refuses with the trial reason once the trial credits are used up', async () => {
    await expect(
      guardFor({
        standing: standing(15_000_000),
      }).ensureSubscribedOrTrialCreditsLeft(orgId),
    ).rejects.toBeInstanceOf(TrialCreditsExhaustedError);
  });

  it('refuses with the no-subscription reason when the organization never had a trial', async () => {
    await expect(
      guardFor({ standing: null }).ensureSubscribedOrTrialCreditsLeft(orgId),
    ).rejects.toBeInstanceOf(NoActiveSubscriptionError);
  });

  it('refuses with the no-subscription reason after the subscription that ended the trial has ended', async () => {
    await expect(
      guardFor({
        standing: standing(0, true),
      }).ensureSubscribedOrTrialCreditsLeft(orgId),
    ).rejects.toBeInstanceOf(NoActiveSubscriptionError);
  });

  it('refuses with a 403 whose client response carries no trial credit figures', async () => {
    const error: unknown = await guardFor({
      standing: standing(16_000_000),
    })
      .ensureSubscribedOrTrialCreditsLeft(orgId)
      .catch((refusal: unknown) => refusal);

    expect(error).toBeInstanceOf(TrialCreditsExhaustedError);
    const refusal = error as TrialCreditsExhaustedError;
    expect(refusal.statusCode).toBe(403);
    expect(refusal.toClientResponse()).toEqual({
      code: 'TRIAL_CREDITS_EXHAUSTED',
      message:
        'Your trial credits are used up. Upgrade to a paid plan to continue.',
      metadata: { orgId },
    });
  });
});
