import { randomUUID } from 'crypto';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { GetUserCostInWindowsQuery } from 'src/domain/usage/application/use-cases/get-user-cost-in-windows/get-user-cost-in-windows.query';
import type { GetUserCostInWindowsUseCase } from 'src/domain/usage/application/use-cases/get-user-cost-in-windows/get-user-cost-in-windows.use-case';
import type { CostEntry } from 'src/domain/usage/domain/cost-window';
import type { GetFairUseWindowsUseCase } from 'src/iam/platform-config/application/use-cases/get-fair-use-windows/get-fair-use-windows.use-case';
import type { FairUseWindows } from 'src/iam/platform-config/domain/fair-use-windows';
import { TokenPricing } from 'src/iam/quotas/application/models/call-pricing.model';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import { FairUseCheckpoint } from 'src/iam/quotas/domain/fair-use-checkpoint';
import type { IsUsageBasedSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/is-usage-based-subscription/is-usage-based-subscription.use-case';
import { CheckFairUseQuery } from './check-fair-use.query';
import { CheckFairUseUseCase } from './check-fair-use.use-case';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-12-16T10:00:00.000Z');

const userId = randomUUID();
const apiKeyId = randomUUID();
const orgId = randomUUID();

const paidModel = TokenPricing.of({
  provider: ModelProvider.ANTHROPIC,
  name: 'claude-sonnet-5-5',
  inputTokenCost: 3,
  outputTokenCost: 15,
});
const freeModel = TokenPricing.of({
  provider: ModelProvider.OLLAMA,
  name: 'gpt-oss-120b',
});

const at = (offsetMs: number): Date => new Date(NOW.getTime() + offsetMs);
const spent = (costEur: number, agoMs: number): CostEntry => ({
  createdAt: at(-agoMs),
  costEur,
});

describe('CheckFairUseUseCase', () => {
  let windows: FairUseWindows;
  let entries: CostEntry[];
  let usageBased: boolean;
  let useCase: CheckFairUseUseCase;

  beforeEach(() => {
    windows = {
      short: { lengthMs: 5 * HOUR, amountEur: 8 },
      long: { lengthMs: 7 * DAY, amountEur: 25 },
    };
    entries = [];
    usageBased = false;
    // The user's ledger, measured from NOW by the real window arithmetic.
    const ledger = {
      execute: (query: GetUserCostInWindowsQuery) =>
        Promise.resolve(
          query.windows.map((window) =>
            window.measure(
              entries
                .filter((entry) => entry.createdAt > window.start(NOW))
                .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
            ),
          ),
        ),
    } as unknown as GetUserCostInWindowsUseCase;
    useCase = new CheckFairUseUseCase(
      {
        execute: () => Promise.resolve(usageBased),
      } as unknown as IsUsageBasedSubscriptionUseCase,
      {
        execute: () => Promise.resolve(windows),
      } as unknown as GetFairUseWindowsUseCase,
      ledger,
    );
  });

  const check = (
    query: Partial<{
      principal: CheckFairUseQuery['principal'];
      pricing: CheckFairUseQuery['pricing'];
      checkpoint: FairUseCheckpoint;
    }> = {},
  ): Promise<void> =>
    useCase.execute(
      new CheckFairUseQuery(
        query.principal ?? { userId, orgId },
        query.pricing === undefined ? paidModel : query.pricing,
        query.checkpoint,
      ),
    );

  async function refusal(
    query: Parameters<typeof check>[0] = {},
  ): Promise<FairUseLimitReachedError> {
    const error = await check(query).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FairUseLimitReachedError);
    return error as FairUseLimitReachedError;
  }

  it('admits paid work while the cost stays below both windows', async () => {
    entries = [spent(7.99, HOUR), spent(10, 2 * DAY)];

    await expect(check()).resolves.toBeUndefined();
  });

  it('refuses paid work once the short window reaches its amount, telling only when it is available again', async () => {
    entries = [spent(5, 4 * HOUR), spent(3, HOUR)];

    const error = await refusal();

    expect(error.statusCode).toBe(429);
    expect(error.toClientResponse()).toEqual({
      code: 'FAIR_USE_LIMIT_REACHED',
      message: `Fair use limit reached. Available again at ${at(HOUR).toISOString()}.`,
      metadata: { availableAt: at(HOUR).toISOString(), window: 'short' },
    });
  });

  it('names the window that falls below its amount last when both are reached', async () => {
    entries = [spent(20, 6 * DAY), spent(8, HOUR)];

    const error = await refusal();

    expect(error.metadata).toEqual({
      availableAt: at(DAY).toISOString(),
      window: 'long',
    });
  });

  it('lets a run in progress continue above the amount until 1.2 times it', async () => {
    entries = [spent(9.5, HOUR)];

    await expect(
      check({ checkpoint: FairUseCheckpoint.IN_RUN }),
    ).resolves.toBeUndefined();
    await refusal({ checkpoint: FairUseCheckpoint.START });
  });

  it('stops a run in progress at 1.2 times a window, available again once the cost is below the amount itself', async () => {
    entries = [spent(2, 4 * HOUR), spent(4, 3 * HOUR), spent(4, HOUR)];

    const error = await refusal({ checkpoint: FairUseCheckpoint.IN_RUN });

    // Below 1.2 times the amount after the first entry drops out (in 1 h),
    // below the amount only after the second one (in 2 h).
    expect(error.metadata).toEqual({
      availableAt: at(2 * HOUR).toISOString(),
      window: 'short',
    });
  });

  it('never refuses free work, even above both windows', async () => {
    entries = [spent(30, HOUR)];

    await expect(check({ pricing: freeModel })).resolves.toBeUndefined();
  });

  it('refuses a paid feature without a price of its own while a window is reached', async () => {
    entries = [spent(30, HOUR)];

    await refusal({ pricing: null });
  });

  it("never refuses a usage-based organization's user", async () => {
    usageBased = true;
    entries = [spent(30, HOUR)];

    await expect(check()).resolves.toBeUndefined();
  });

  it('never refuses an API key', async () => {
    entries = [spent(30, HOUR)];

    await expect(
      check({ principal: { apiKeyId, orgId } }),
    ).resolves.toBeUndefined();
  });

  it('decides the next check by a window changed in Platform config', async () => {
    entries = [spent(10, HOUR)];
    await refusal();

    windows = { ...windows, short: { lengthMs: 5 * HOUR, amountEur: 12 } };

    await expect(check()).resolves.toBeUndefined();
  });
});
