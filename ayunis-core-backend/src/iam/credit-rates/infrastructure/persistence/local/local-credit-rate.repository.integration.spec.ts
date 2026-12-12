import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntitySchema, QueryFailedError } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { DuplicateCreditRateNameError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { LocalCreditRateRepository } from './local-credit-rate.repository';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import { CreditRateRecord } from './schema/credit-rate.record';

// The real record extends BaseRecord, whose UUID-typed id has no design type
// under ts-jest, so the table is declared as an entity schema with the
// record's constraints.
const creditRateSchema = new EntitySchema<CreditRateRecord>({
  name: 'CreditRateRecord',
  target: CreditRateRecord,
  tableName: 'credit_rates',
  columns: {
    id: { type: 'varchar', primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    name: { type: 'varchar', length: 100 },
    creditsPerEuro: {
      type: 'decimal',
      precision: 16,
      scale: 2,
      transformer: { to: (value: number) => value, from: Number },
    },
  },
  uniques: [{ columns: ['name'] }],
  checks: [{ expression: '"creditsPerEuro" > 0' }],
});

describe('LocalCreditRateRepository', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalCreditRateRepository;

  beforeAll(async () => {
    schemaName = `credit_rates_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [creditRateSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();

    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    repository = new LocalCreditRateRepository(
      new CreditRateMapper(),
      new TransactionHost<TransactionalAdapterTypeOrm>({
        ...adapter.optionsFactory(dataSource),
        connectionName: undefined,
        enableTransactionProxy: false,
        defaultTxOptions: {},
        extraProviderTokens: [],
      }),
    );
  }, 30_000);

  afterEach(async () => {
    await dataSource.getRepository(CreditRateRecord).clear();
  });

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  const create = (name: string, creditsPerEuro: number) =>
    repository.create(new CreditRate({ name, creditsPerEuro }));

  it('refuses a second credit rate with a taken name', async () => {
    await create('Standard', 1000);

    await expect(create('Standard', 800)).rejects.toThrow(
      DuplicateCreditRateNameError,
    );
    expect(await repository.findAll()).toHaveLength(1);
  });

  it('refuses renaming a credit rate to a taken name and keeps both unchanged', async () => {
    await create('Standard', 1000);
    const discount = await create('Discount', 800);

    await expect(
      repository.update(discount.id, { name: 'Standard', creditsPerEuro: 1 }),
    ).rejects.toThrow(DuplicateCreditRateNameError);
    expect(
      (await repository.findAll()).map(({ name, creditsPerEuro }) => ({
        name,
        creditsPerEuro,
      })),
    ).toEqual([
      { name: 'Discount', creditsPerEuro: 800 },
      { name: 'Standard', creditsPerEuro: 1000 },
    ]);
  });

  it('changes only the given field and returns the stored credit rate', async () => {
    const standard = await create('Standard', 1000);

    const renamed = await repository.update(standard.id, { name: 'Basic' });
    const revalued = await repository.update(standard.id, {
      creditsPerEuro: 1250.5,
    });

    expect(renamed).toMatchObject({ name: 'Basic', creditsPerEuro: 1000 });
    expect(revalued).toMatchObject({ name: 'Basic', creditsPerEuro: 1250.5 });
    expect(await repository.findAll()).toEqual([revalued]);
  });

  it('keeps a credit rate unchanged when its own name is saved again', async () => {
    const standard = await create('Standard', 1000);

    const updated = await repository.update(standard.id, {
      name: 'Standard',
    });

    expect(updated).toMatchObject({ name: 'Standard', creditsPerEuro: 1000 });
  });

  it('reports a missing credit rate on update and delete instead of creating or ignoring it', async () => {
    const missingId = randomUUID();

    expect(await repository.update(missingId, { name: 'Standard' })).toBeNull();
    expect(await repository.delete(missingId)).toBe(false);
    expect(await repository.findAll()).toEqual([]);
  });

  it('frees the name of a deleted credit rate for a new one', async () => {
    const standard = await create('Standard', 1000);

    expect(await repository.delete(standard.id)).toBe(true);
    await create('Standard', 900);

    expect(await repository.findAll()).toEqual([
      expect.objectContaining({ name: 'Standard', creditsPerEuro: 900 }),
    ]);
  });

  it.each([0, -5])(
    'stores no credit rate with %s credits per euro',
    async (creditsPerEuro) => {
      await expect(create('Free', creditsPerEuro)).rejects.toThrow(
        QueryFailedError,
      );
      expect(await repository.findAll()).toEqual([]);
    },
  );
});
