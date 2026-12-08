import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { LocalOrgsRepository } from './local-orgs.repository';

const orgSchema = new EntitySchema<OrgRecord>({
  name: 'OrgRecord',
  target: OrgRecord,
  tableName: 'orgs',
  columns: {
    id: { type: String, primary: true },
    name: { type: String },
    setupCompletedAt: { type: 'timestamptz', nullable: true },
  },
});

describe('LocalOrgsRepository org setup', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalOrgsRepository;

  const anOrg = async (setupCompletedAt: Date | null): Promise<UUID> => {
    const id = randomUUID();
    await dataSource
      .getRepository(OrgRecord)
      .insert({ id, name: 'Stadt Musterstadt', setupCompletedAt });
    return id;
  };
  const completedAt = async (id: UUID) =>
    (await dataSource.getRepository(OrgRecord).findOneByOrFail({ id }))
      .setupCompletedAt;

  beforeAll(async () => {
    schemaName = `orgs_setup_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      logging: false,
      entities: [orgSchema],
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
    repository = new LocalOrgsRepository(
      new TransactionHost<TransactionalAdapterTypeOrm>({
        ...adapter.optionsFactory(dataSource),
        connectionName: undefined,
        enableTransactionProxy: false,
        defaultTxOptions: {},
        extraProviderTokens: [],
      }),
    );
  }, 30_000);

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  it('completes the setup of an organization that is not set up', async () => {
    const id = await anOrg(null);

    await expect(repository.markSetupCompleted(id)).resolves.toBe(true);
    expect(await completedAt(id)).toBeInstanceOf(Date);
  });

  // The second of two admins finishing together must not apply their answers.
  it('lets only one of two concurrent completions win', async () => {
    const id = await anOrg(null);

    const results = await Promise.all([
      repository.markSetupCompleted(id),
      repository.markSetupCompleted(id),
    ]);

    expect(results.sort()).toEqual([false, true]);
  });

  it('keeps the first completion time of an organization already set up', async () => {
    const first = new Date('2026-11-02T09:00:00.000Z');
    const id = await anOrg(first);

    await expect(repository.markSetupCompleted(id)).resolves.toBe(false);
    expect(await completedAt(id)).toEqual(first);
  });
});
