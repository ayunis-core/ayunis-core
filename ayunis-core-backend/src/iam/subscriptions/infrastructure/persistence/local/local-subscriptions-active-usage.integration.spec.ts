import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { isActive } from 'src/iam/subscriptions/application/util/is-active.util';
import { SubscriptionBillingInfo } from 'src/iam/subscriptions/domain/subscription-billing-info.entity';
import { UsageBasedSubscription } from 'src/iam/subscriptions/domain/usage-based-subscription.entity';
import type { SubscriptionBillingInfoMapper } from 'src/iam/subscriptions/infrastructure/persistence/local/mappers/subscription-billing-info.mapper';
import type { SubscriptionMapper } from 'src/iam/subscriptions/infrastructure/persistence/local/mappers/subscription.mapper';
import { SubscriptionRecord } from 'src/iam/subscriptions/infrastructure/persistence/local/schema/subscription.record';
import { LocalSubscriptionsRepository } from './local-subscriptions.repository';

const subscriptionSchema = new EntitySchema<
  SubscriptionRecord & { type: string }
>({
  name: 'SubscriptionRecord',
  target: SubscriptionRecord,
  tableName: 'subscriptions',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    orgId: { type: String },
    type: { type: String },
    startsAt: { type: 'timestamp' },
    cancelledAt: { type: 'timestamp', nullable: true },
    endsAt: { type: 'timestamp', nullable: true },
  },
});

interface SubscriptionFixture {
  name: string;
  startsAt: string;
  cancelledAt?: string;
  endsAt?: string;
}

const NOW = new Date('2026-03-30T12:00:00.000Z');

const fixtures: SubscriptionFixture[] = [
  { name: 'open-ended', startsAt: '2026-01-01T00:00:00Z' },
  { name: 'not started yet', startsAt: '2026-04-01T00:00:00Z' },
  {
    name: 'explicit end in the future',
    startsAt: '2026-01-01T00:00:00Z',
    endsAt: '2026-04-01T00:00:00Z',
  },
  {
    name: 'explicit end in the past',
    startsAt: '2026-01-01T00:00:00Z',
    endsAt: '2026-03-30T11:59:59Z',
  },
  {
    name: 'cancelled this month with the end stored',
    startsAt: '2026-01-01T00:00:00Z',
    cancelledAt: '2026-03-10T09:00:00Z',
    endsAt: '2026-04-01T00:00:00Z',
  },
  {
    name: 'cancelled this month without a stored end',
    startsAt: '2026-01-01T00:00:00Z',
    cancelledAt: '2026-03-10T09:00:00Z',
  },
  {
    name: 'cancelled last month without a stored end',
    startsAt: '2026-01-01T00:00:00Z',
    cancelledAt: '2026-02-20T09:00:00Z',
  },
  {
    name: 'cancelled before its start without a stored end',
    startsAt: '2026-03-20T00:00:00Z',
    cancelledAt: '2026-03-10T09:00:00Z',
  },
];

const toDomain = (fixture: SubscriptionFixture, orgId: UUID) =>
  new UsageBasedSubscription({
    orgId,
    monthlyCredits: 500,
    startsAt: new Date(fixture.startsAt),
    cancelledAt: fixture.cancelledAt ? new Date(fixture.cancelledAt) : null,
    endsAt: fixture.endsAt ? new Date(fixture.endsAt) : null,
    billingInfo: new SubscriptionBillingInfo({
      companyName: 'Active usage test',
      street: 'Test',
      houseNumber: '1',
      postalCode: '10115',
      city: 'Berlin',
      country: 'DE',
    }),
  });

describe('LocalSubscriptionsRepository active usage-based orgs', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalSubscriptionsRepository;
  const orgIdByName = new Map<string, UUID>();

  beforeAll(async () => {
    schemaName = `ayc1169_active_usage_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      logging: false,
      entities: [subscriptionSchema],
      migrations: [],
      migrationsRun: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();

    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    repository = new LocalSubscriptionsRepository(
      {} as SubscriptionMapper,
      {} as SubscriptionBillingInfoMapper,
      dataSource,
      new TransactionHost<TransactionalAdapterTypeOrm>({
        ...adapter.optionsFactory(dataSource),
        connectionName: undefined,
        enableTransactionProxy: false,
        defaultTxOptions: {},
        extraProviderTokens: [],
      }),
    );

    for (const fixture of fixtures) {
      const orgId = randomUUID();
      orgIdByName.set(fixture.name, orgId);
      await dataSource.getRepository(SubscriptionRecord).insert({
        id: randomUUID(),
        orgId,
        type: 'USAGE_BASED',
        startsAt: new Date(fixture.startsAt),
        cancelledAt: fixture.cancelledAt ? new Date(fixture.cancelledAt) : null,
        endsAt: fixture.endsAt ? new Date(fixture.endsAt) : null,
      } as Partial<SubscriptionRecord>);
    }
  }, 30_000);

  afterAll(async () => {
    jest.useRealTimers();
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  it('returns exactly the orgs whose subscription isActive() reports as serving', async () => {
    const activeOrgIds = await repository.findActiveUsageBasedOrgIds(NOW);

    jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] });
    const expected = fixtures
      .filter((fixture) =>
        isActive(toDomain(fixture, orgIdByName.get(fixture.name)!)),
      )
      .map((fixture) => fixture.name);
    const actual = fixtures
      .filter((fixture) =>
        activeOrgIds.includes(orgIdByName.get(fixture.name)!),
      )
      .map((fixture) => fixture.name);

    expect(actual).toEqual(expected);
    expect(actual).toEqual([
      'open-ended',
      'explicit end in the future',
      'cancelled this month with the end stored',
    ]);
  });
});
