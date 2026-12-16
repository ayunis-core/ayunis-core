import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import type { DataSource } from 'typeorm';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { CostWindow } from 'src/domain/usage/domain/cost-window';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { LocalUsageRepository } from 'src/domain/usage/infrastructure/persistence/local-usage/local-usage.repository';
import { LocalUserCostRepository } from 'src/domain/usage/infrastructure/persistence/local-usage/local-user-cost.repository';
import { UsageRecord } from 'src/domain/usage/infrastructure/persistence/local-usage/schema/usage.record';
import {
  createLocalUsageRepository,
  createOrganization,
  createTransactionHost,
  createUsageDataSource,
  dropUsageDataSource,
} from 'src/domain/usage/infrastructure/persistence/local-usage/testing/usage-db.fixtures';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/persistence/local/schema/api-key.record';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { GetUserCostInWindowsQuery } from './get-user-cost-in-windows.query';
import { GetUserCostInWindowsUseCase } from './get-user-cost-in-windows.use-case';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const shortWindow = new CostWindow(5 * HOUR, 8);
const longWindow = new CostWindow(7 * DAY, 25);

describe('GetUserCostInWindowsUseCase', () => {
  let dataSource: DataSource;
  let usageRepository: LocalUsageRepository;
  let useCase: GetUserCostInWindowsUseCase;
  let orgId: UUID;

  beforeAll(async () => {
    dataSource = await createUsageDataSource();
    usageRepository = createLocalUsageRepository(
      dataSource,
      createTransactionHost(dataSource),
    );
    useCase = new GetUserCostInWindowsUseCase(
      new LocalUserCostRepository(dataSource.getRepository(UsageRecord)),
    );
    orgId = await createOrganization(dataSource);
  }, 30_000);

  afterEach(() => jest.useRealTimers());

  afterAll(() => dropUsageDataSource(dataSource), 30_000);

  async function createUser(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(UserRecord).insert({ id });
    return id;
  }

  async function createApiKey(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(ApiKeyRecord).insert({ id });
    return id;
  }

  /** Records an entry that cost `costEur` (`null`: unpriced) at `createdAt`. */
  async function record(
    attribution: Attribution,
    costEur: number | null,
    createdAt: Date,
    { organizationId = orgId, creditsPerEuro = 1000 } = {},
  ): Promise<void> {
    await usageRepository.save(
      new Usage({
        organizationId,
        attribution,
        category: UsageCategory.RECORDINGS,
        consumption: new AudioConsumption({
          providerModel: new ProviderModel(
            ModelProvider.MISTRAL,
            'voxtral-mini-latest',
          ),
          seconds: 60,
          eurPerMinute: costEur,
        }),
        charge: Charge.of(costEur, creditsPerEuro),
        requestId: randomUUID(),
        createdAt,
      }),
    );
  }

  function ago(ms: number): Date {
    return new Date(Date.now() - ms);
  }

  async function costs(
    userId: UUID,
    windows: CostWindow[],
    organizationId = orgId,
  ) {
    const usage = await useCase.execute(
      new GetUserCostInWindowsQuery(organizationId, userId, windows),
    );
    return usage.map(({ costEur, availableAt }) => ({
      costEur,
      availableAt: availableAt?.toISOString() ?? null,
    }));
  }

  function freezeTimeAt(at: Date): void {
    jest.useFakeTimers({
      now: at,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  }

  it('counts the entries recorded within each window and not those older than it, returning no time below the amount', async () => {
    const userId = await createUser();
    const user = Attribution.user(userId);
    await record(user, 3, ago(1 * HOUR));
    await record(user, 4, ago(6 * HOUR));
    await record(user, 10, ago(8 * DAY));

    expect(await costs(userId, [shortWindow, longWindow])).toEqual([
      { costEur: 3, availableAt: null },
      { costEur: 7, availableAt: null },
    ]);
  });

  it('sums the EUR cost, so users of organizations with different credit rates get the same sums', async () => {
    const cheapOrgId = await createOrganization(dataSource);
    const dearOrgId = await createOrganization(dataSource);
    const cheapUserId = await createUser();
    const dearUserId = await createUser();
    const createdAt = ago(1 * HOUR);
    await record(Attribution.user(cheapUserId), 1, createdAt, {
      organizationId: cheapOrgId,
      creditsPerEuro: 2,
    });
    await record(Attribution.user(dearUserId), 1, createdAt, {
      organizationId: dearOrgId,
      creditsPerEuro: 5,
    });

    const cheap = await costs(
      cheapUserId,
      [shortWindow, longWindow],
      cheapOrgId,
    );
    const dear = await costs(dearUserId, [shortWindow, longWindow], dearOrgId);

    expect(cheap).toEqual(dear);
    expect(cheap.map(({ costEur }) => costEur)).toEqual([1, 1]);
  });

  it("adds nothing for organization, API-key, unpriced, another user's or another organization's entries", async () => {
    const userId = await createUser();
    const otherUserId = await createUser();
    const apiKeyId = await createApiKey();
    const otherOrgId = await createOrganization(dataSource);
    const createdAt = ago(1 * HOUR);
    await record(Attribution.user(userId), 1, createdAt);
    await record(Attribution.user(userId), null, ago(2 * HOUR));
    await record(Attribution.organization(), 5, ago(3 * HOUR));
    await record(Attribution.apiKey(apiKeyId), 5, ago(3 * HOUR));
    await record(Attribution.user(otherUserId), 5, ago(3 * HOUR));
    await record(Attribution.user(userId), 5, ago(3 * HOUR), {
      organizationId: otherOrgId,
    });

    // The first window is reached, so its entries are loaded as well.
    expect(
      await costs(userId, [new CostWindow(5 * HOUR, 1), longWindow]),
    ).toEqual([
      {
        costEur: 1,
        availableAt: new Date(createdAt.getTime() + 5 * HOUR).toISOString(),
      },
      { costEur: 1, availableAt: null },
    ]);
  });

  it('returns the earliest moment a reached window falls below its amount when one large entry drops out', async () => {
    const userId = await createUser();
    const user = Attribution.user(userId);
    await record(user, 1, ago(4 * HOUR));
    const large = ago(3 * HOUR);
    await record(user, 9, large);
    await record(user, 1, ago(1 * HOUR));
    const availableAt = new Date(large.getTime() + 5 * HOUR);

    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 11, availableAt: availableAt.toISOString() },
    ]);

    freezeTimeAt(new Date(availableAt.getTime() - 1));
    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 10, availableAt: availableAt.toISOString() },
    ]);

    freezeTimeAt(availableAt);
    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 1, availableAt: null },
    ]);
  });

  it('returns the earliest moment a reached window falls below its amount when several small entries drop out', async () => {
    const userId = await createUser();
    const user = Attribution.user(userId);
    const createdAts = [270, 240, 210, 180, 150, 120, 90, 60, 30, 10].map(
      (minutes) => ago(minutes * 60 * 1000),
    );
    for (const createdAt of createdAts) await record(user, 1, createdAt);
    // €10 minus the three oldest entries is €7, below €8.
    const availableAt = new Date(createdAts[2].getTime() + 5 * HOUR);

    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 10, availableAt: availableAt.toISOString() },
    ]);

    freezeTimeAt(new Date(availableAt.getTime() - 1));
    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 8, availableAt: availableAt.toISOString() },
    ]);

    freezeTimeAt(availableAt);
    expect(await costs(userId, [shortWindow])).toEqual([
      { costEur: 7, availableAt: null },
    ]);
  });

  it('counts a window as reached when its costs add up exactly to the amount, despite float rounding', async () => {
    const userId = await createUser();
    const user = Attribution.user(userId);
    const oldest = ago(2 * HOUR);
    // 0.1 + 0.7 is 0.7999999999999999 in floating point.
    await record(user, 0.1, oldest);
    await record(user, 0.7, ago(1 * HOUR));

    expect(await costs(userId, [new CostWindow(5 * HOUR, 0.8)])).toEqual([
      {
        costEur: 0.8,
        availableAt: new Date(oldest.getTime() + 5 * HOUR).toISOString(),
      },
    ]);
  });
});
