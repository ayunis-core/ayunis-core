import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ClsModule } from 'nestjs-cls';
import {
  ClsPluginTransactional,
  TransactionHost,
} from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { AnonymiseOrgUsageUseCase } from 'src/domain/usage/application/use-cases/anonymise-org-usage/anonymise-org-usage.use-case';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import type { LocalUsageRepository } from 'src/domain/usage/infrastructure/persistence/local-usage/local-usage.repository';
import {
  createLocalUsageRepository,
  createOrganization,
  createUsageDataSource,
  dropUsageDataSource,
} from 'src/domain/usage/infrastructure/persistence/local-usage/testing/usage-db.fixtures';
import { OrgsRepository } from 'src/iam/orgs/application/ports/orgs.repository.port';
import { DeleteOrgCommand } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.command';
import { DeleteOrgUseCase } from 'src/iam/orgs/application/use-cases/delete-org/delete-org.use-case';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { UsageOrgDeletionRequestedListener } from './org-deletion-requested.listener';

interface StoredRow {
  id: string;
  organizationId: string | null;
  anonymous_organization_id: string | null;
}

describe('Organization deletion anonymises usage', () => {
  let dataSource: DataSource;
  let module: TestingModule;
  let txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  let usageRepository: LocalUsageRepository;
  let deleteOrg: DeleteOrgUseCase;
  let orgId: UUID;

  const orgs = {
    lockForLifecycleMutation: jest.fn(async (id: UUID) => {
      await txHost.tx.getRepository(OrgRecord).findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
    }),
    delete: jest.fn(async (id: UUID) => {
      await txHost.tx.getRepository(OrgRecord).delete({ id });
    }),
  };

  beforeAll(async () => {
    dataSource = await createUsageDataSource();
    const database = {
      module: class UsageDatabaseModule {},
      global: true,
      providers: [{ provide: DataSource, useValue: dataSource }],
      exports: [DataSource],
    };
    module = await Test.createTestingModule({
      imports: [
        database,
        ClsModule.forRoot({
          global: true,
          plugins: [
            new ClsPluginTransactional({
              imports: [database],
              adapter: new TransactionalAdapterTypeOrm({
                dataSourceToken: DataSource,
              }),
            }),
          ],
        }),
        EventEmitterModule.forRoot(),
      ],
      providers: [
        DeleteOrgUseCase,
        { provide: OrgsRepository, useValue: orgs },
        UsageOrgDeletionRequestedListener,
        AnonymiseOrgUsageUseCase,
        {
          provide: UsageRepository,
          inject: [TransactionHost],
          useFactory: (host: TransactionHost<TransactionalAdapterTypeOrm>) =>
            createLocalUsageRepository(dataSource, host),
        },
      ],
    }).compile();
    await module.init();
    txHost = module.get(TransactionHost);
    usageRepository = module.get(UsageRepository);
    deleteOrg = module.get(DeleteOrgUseCase);
  }, 30_000);

  afterAll(async () => {
    await module?.close();
    await dropUsageDataSource(dataSource);
  }, 30_000);

  beforeEach(async () => {
    orgId = await createOrganization(dataSource);
    for (const attribution of [
      Attribution.organization(),
      Attribution.organization(),
    ]) {
      await usageRepository.save(transcription(orgId, attribution));
    }
  });

  function transcription(organizationId: UUID, attribution: Attribution) {
    return new Usage({
      organizationId,
      attribution,
      category: UsageCategory.RECORDINGS,
      consumption: new AudioConsumption({
        providerModel: new ProviderModel(
          ModelProvider.MISTRAL,
          'voxtral-mini-latest',
        ),
        seconds: 600,
        eurPerMinute: 0.006,
      }),
      charge: Charge.of(0.06, 1000),
      requestId: randomUUID(),
    });
  }

  function rows(): Promise<StoredRow[]> {
    const { schema } = dataSource.options as PostgresConnectionOptions;
    return dataSource.query(
      `SELECT "id", "organizationId", "anonymous_organization_id" FROM "${schema}"."usage" ORDER BY "id"`,
    );
  }

  function organizationExists(): Promise<boolean> {
    return dataSource.getRepository(OrgRecord).existsBy({ id: orgId });
  }

  it('deletes the organization and keeps its usage only under a new organization id', async () => {
    const before = await rows();

    await deleteOrg.execute(new DeleteOrgCommand(orgId));

    const after = await rows();
    const kept = after.filter(
      (row) => !before.some((original) => original.id === row.id),
    );
    expect(await organizationExists()).toBe(false);
    expect(after.some((row) => row.organizationId === orgId)).toBe(false);
    expect(kept).toHaveLength(2);
    const anonymousIds = new Set(
      kept.map((row) => row.anonymous_organization_id),
    );
    expect(anonymousIds.size).toBe(1);
    expect(anonymousIds.has(null)).toBe(false);
  });

  it('keeps the usage unchanged when the organization cannot be deleted', async () => {
    const before = await rows();
    orgs.delete.mockRejectedValueOnce(new Error('organization delete failed'));

    await expect(
      deleteOrg.execute(new DeleteOrgCommand(orgId)),
    ).rejects.toThrow();

    expect(await organizationExists()).toBe(true);
    expect(await rows()).toEqual(before);
  });

  it('rejects the deletion when the usage cannot be anonymised', async () => {
    const before = await rows();
    jest
      .spyOn(usageRepository, 'anonymiseOrganization')
      .mockRejectedValueOnce(new Error('anonymisation failed'));

    await expect(
      deleteOrg.execute(new DeleteOrgCommand(orgId)),
    ).rejects.toThrow();

    expect(await organizationExists()).toBe(true);
    expect(await rows()).toEqual(before);
  });
});
