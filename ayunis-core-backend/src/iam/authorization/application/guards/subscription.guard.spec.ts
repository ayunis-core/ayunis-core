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

  describe('ActiveUser principal (JWT path)', () => {
    it('grants access when an active subscription matches the type filter', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: true,
        subscriptionType: SubscriptionType.USAGE_BASED,
      });

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { id: userId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
      expect(hasActiveSubscriptionUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ orgId, type: SubscriptionType.USAGE_BASED }),
      );
    });

    it('falls through to trial when no matching subscription is found', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
      getTrialStandingUseCase.execute.mockResolvedValue(standing(14_999_999.5));

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { id: userId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
    });

    it('throws a usage-based SubscriptionRequiredError when the filter is unmet AND trial is exhausted', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
      getTrialStandingUseCase.execute.mockResolvedValue(standing(15_000_000));

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { id: userId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        statusCode: 403,
        message: expect.stringContaining('usage-based'),
      });
    });

    it('throws an active-subscription SubscriptionRequiredError for an untyped gate', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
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
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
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
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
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

    it('grants access on the unfiltered form when any active subscription exists', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: true,
        subscriptionType: SubscriptionType.SEAT_BASED,
      });

      const { context, reflector } = createContext({
        options: {},
        user: { id: userId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
      expect(hasActiveSubscriptionUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ orgId, type: undefined }),
      );
    });
  });

  describe('ApiKeyPrincipal (api-key path)', () => {
    it('grants access when an active usage-based subscription exists', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: true,
        subscriptionType: SubscriptionType.USAGE_BASED,
      });

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { apiKeyId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
    });

    it('grants access via trial when no matching subscription exists', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
      getTrialStandingUseCase.execute.mockResolvedValue(standing(0));

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { apiKeyId, orgId },
      });

      const result = await makeGuard(reflector).canActivate(context);

      expect(result).toBe(true);
    });

    it('denies a seat-based organization whose trial its subscription ended, though allowance is left', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
      getTrialStandingUseCase.execute.mockResolvedValue(standing(0, true));

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { apiKeyId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION_REQUIRED',
        message: expect.stringContaining('usage-based'),
      });
    });

    it('denies (throws SubscriptionRequiredError) when seat-only and trial-exhausted under a usage-based filter', async () => {
      hasActiveSubscriptionUseCase.execute.mockResolvedValue({
        hasActiveSubscription: false,
        subscriptionType: null,
      });
      getTrialStandingUseCase.execute.mockResolvedValue(standing(15_000_000));

      const { context, reflector } = createContext({
        options: { type: SubscriptionType.USAGE_BASED },
        user: { apiKeyId, orgId },
      });

      await expect(
        makeGuard(reflector).canActivate(context),
      ).rejects.toBeInstanceOf(SubscriptionRequiredError);
    });
  });
});
