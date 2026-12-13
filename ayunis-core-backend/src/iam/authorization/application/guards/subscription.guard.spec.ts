import { createLoggerMock } from 'src/common/testing/logger.mock';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { SubscriptionGuard } from './subscription.guard';
import type { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import type { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { REQUIRE_SUBSCRIPTION_KEY } from 'src/iam/authorization/application/decorators/subscription.decorator';
import { IS_PUBLIC_KEY } from 'src/common/guards/public.guard';
import { TrialStanding } from 'src/iam/trials/application/models/trial-standing';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { SubscriptionRequiredError } from 'src/iam/authorization/application/authorization.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';

interface ContextOverrides {
  options?: unknown;
  isPublic?: boolean;
  user?: { id?: UUID; orgId?: UUID } | { apiKeyId: UUID; orgId: UUID };
}

function createContext(overrides: ContextOverrides): {
  context: ExecutionContext;
  reflector: Reflector;
} {
  const reflector = new Reflector();
  jest
    .spyOn(reflector, 'getAllAndOverride')
    .mockImplementation((key: unknown) => {
      if (key === REQUIRE_SUBSCRIPTION_KEY) return overrides.options;
      if (key === IS_PUBLIC_KEY) return overrides.isPublic ?? false;
      return undefined;
    });

  const request = {
    user: overrides.user,
  } as unknown as Request;

  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, reflector };
}

describe('SubscriptionGuard', () => {
  const orgId = randomUUID();
  const userId = randomUUID();
  const apiKeyId = randomUUID();

  let hasActiveSubscriptionUseCase: jest.Mocked<HasActiveSubscriptionUseCase>;
  let getTrialStandingUseCase: jest.Mocked<GetTrialStandingUseCase>;
  let logger: ReturnType<typeof createLoggerMock>;

  beforeEach(() => {
    logger = createLoggerMock();
    hasActiveSubscriptionUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<HasActiveSubscriptionUseCase>;
    getTrialStandingUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<GetTrialStandingUseCase>;
  });

  const standing = (creditsUsed: number, endedBySubscription = false) =>
    new TrialStanding(
      new Trial({ orgId, creditAllowance: 15_000_000 }),
      creditsUsed,
      endedBySubscription,
    );

  const makeGuard = (reflector: Reflector): SubscriptionGuard =>
    new SubscriptionGuard(
      reflector,
      hasActiveSubscriptionUseCase,
      getTrialStandingUseCase,
    );

  describe('metadata absent', () => {
    it('allows the request when @RequireSubscription is not set', async () => {
      const { context, reflector } = createContext({ options: undefined });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
      expect(hasActiveSubscriptionUseCase.execute).not.toHaveBeenCalled();
      expect(getTrialStandingUseCase.execute).not.toHaveBeenCalled();
    });
  });

  describe('public route deferral', () => {
    it('returns true without checking when route is @Public() and no principal yet', async () => {
      const { context, reflector } = createContext({
        options: {},
        isPublic: true,
        user: undefined,
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
      expect(hasActiveSubscriptionUseCase.execute).not.toHaveBeenCalled();
    });

    it('returns false when route is not @Public() and no principal is present', async () => {
      const { context, reflector } = createContext({
        options: {},
        isPublic: false,
        user: undefined,
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(false);
      expect(hasActiveSubscriptionUseCase.execute).not.toHaveBeenCalled();
    });
  });

  /** Answers the use case like the subscriptions module: a type filter only matches that type. */
  const activeSubscription = (type: SubscriptionType | null) =>
    hasActiveSubscriptionUseCase.execute.mockImplementation(async (query) => {
      const matches = type !== null && (!query.type || query.type === type);
      return {
        hasActiveSubscription: matches,
        subscriptionType: matches ? type : null,
      };
    });

  describe('API rule (usage-based type filter)', () => {
    const api = { type: SubscriptionType.USAGE_BASED };

    it('grants an API key an organization with an active usage-based subscription', async () => {
      activeSubscription(SubscriptionType.USAGE_BASED);

      const { context, reflector } = createContext({
        options: api,
        user: { apiKeyId, orgId },
      });

      await expect(makeGuard(reflector).canActivate(context)).resolves.toBe(
        true,
      );
    });

    it('refuses a seat-based organization with the usage-based reason, even while its trial would have credits', async () => {
      activeSubscription(SubscriptionType.SEAT_BASED);
      getTrialStandingUseCase.execute.mockResolvedValue(standing(0));

      const { context, reflector } = createContext({
        options: api,
        user: { id: userId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        statusCode: 403,
        message: 'This feature requires a usage-based subscription.',
      });
    });

    it('grants a trial organization while its credits remain', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(standing(14_999_999.5));

      const { context, reflector } = createContext({
        options: api,
        user: { apiKeyId, orgId },
      });

      await expect(makeGuard(reflector).canActivate(context)).resolves.toBe(
        true,
      );
    });

    it('refuses a trial organization with the trial reason once its credits are used up', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(standing(15_000_000));

      const { context, reflector } = createContext({
        options: api,
        user: { apiKeyId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toBeInstanceOf(TrialCreditsExhaustedError);
    });

    it('refuses an organization without a trial with the usage-based reason', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(null);

      const { context, reflector } = createContext({
        options: api,
        user: { id: userId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        message: 'This feature requires a usage-based subscription.',
      });
    });

    it('refuses with the usage-based reason after the subscription that ended the trial has ended', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(standing(0, true));

      const { context, reflector } = createContext({
        options: api,
        user: { apiKeyId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        message: 'This feature requires a usage-based subscription.',
      });
    });
  });

  describe('untyped gate', () => {
    it('grants access when any active subscription exists', async () => {
      activeSubscription(SubscriptionType.SEAT_BASED);

      const { context, reflector } = createContext({
        options: {},
        user: { id: userId, orgId },
      });

      await expect(makeGuard(reflector).canActivate(context)).resolves.toBe(
        true,
      );
    });

    it('throws an active-subscription SubscriptionRequiredError once the trial is used up', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(standing(15_000_000));

      const { context, reflector } = createContext({
        options: {},
        user: { id: userId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        message: 'This feature requires an active subscription.',
      });
    });

    it('denies at warn (not error) with SubscriptionRequiredError when the org has no trial', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockResolvedValue(null);

      const { context, reflector } = createContext({
        options: {},
        user: { id: userId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toBeInstanceOf(SubscriptionRequiredError);
      // A "no trial" denial is a normal authz decision: warn, never error.
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ orgId }),
        'Access denied: no trial found',
      );
      expect(logger.error).not.toHaveBeenCalled();
    });

    it('logs at error and denies when the trial lookup fails unexpectedly', async () => {
      activeSubscription(null);
      getTrialStandingUseCase.execute.mockRejectedValue(
        new Error('db unavailable'),
      );

      const { context, reflector } = createContext({
        options: {},
        user: { id: userId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      // A real fault surfaces at error rather than as a normal denial.
      expect(result).toBe(false);
      expect(logger.error).toHaveBeenCalled();
    });
  });
});
