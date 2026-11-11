import { randomUUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ModelAliasAlreadyExistsError } from 'src/domain/models/application/model-alias.errors';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { LocalModelsRepository } from './local-models.repository';
import { ModelMapper } from './mappers/model.mapper';
import { LanguageModelRecord, type ModelRecord } from './schema/model.record';

// The real records extend BaseRecord, whose UUID-typed id has no design type
// under ts-jest, so the table is declared as an entity schema.
const languageModelSchema = new EntitySchema<LanguageModelRecord>({
  name: 'LanguageModelRecord',
  target: LanguageModelRecord,
  tableName: 'models',
  columns: {
    id: { type: 'varchar', primary: true },
    name: { type: 'varchar' },
    aliases: { type: 'varchar', array: true },
    provider: { type: 'varchar' },
    displayName: { type: 'varchar' },
    isArchived: { type: 'boolean' },
    canStream: { type: 'boolean' },
    canUseTools: { type: 'boolean' },
    isReasoning: { type: 'boolean' },
    canVision: { type: 'boolean' },
    contextWindowSize: { type: 'integer' },
    hasProviderFault: { type: 'boolean' },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
  },
});

describe('LocalModelsRepository aliases', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalModelsRepository;
  let txHost: TransactionHost<TransactionalAdapterTypeOrm>;

  beforeAll(async () => {
    schema = `ayc1705_models_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [languageModelSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(db),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
    repository = new LocalModelsRepository(
      db.getRepository<ModelRecord>(LanguageModelRecord),
      new ModelMapper(),
      txHost,
    );
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  function languageModel(
    overrides: Partial<ConstructorParameters<typeof LanguageModel>[0]> = {},
  ): LanguageModel {
    const name = `gpt-${randomUUID()}`;
    return new LanguageModel({
      name,
      aliases: [name],
      provider: ModelProvider.OPENAI,
      displayName: 'GPT',
      canStream: true,
      canUseTools: true,
      isReasoning: false,
      canVision: false,
      contextWindowSize: 128_000,
      isArchived: false,
      ...overrides,
    });
  }

  async function reload(model: LanguageModel): Promise<LanguageModel> {
    return (await repository.findOneLanguage(model.id)) as LanguageModel;
  }

  it('renames without a cutover: both aliases resolve, and a removed alias is freed for another model', async () => {
    const [old, next] = [`old-${randomUUID()}`, `next-${randomUUID()}`];
    const model = languageModel({ aliases: [old] });
    await repository.save(model);

    await repository.save(languageModel({ ...model, aliases: [old, next] }));
    expect((await reload(model)).aliases).toEqual([old, next]);

    await repository.save(languageModel({ ...model, aliases: [next] }));
    expect((await reload(model)).aliases).toEqual([next]);

    const other = languageModel({ aliases: [old] });
    await repository.save(other);
    expect((await reload(other)).aliases).toEqual([old]);
  });

  it("rejects another model's alias, even an archived one, without moving it or saving the edit", async () => {
    const shared = `shared-${randomUUID()}`;
    const owner = languageModel({ aliases: [shared], isArchived: true });
    const model = languageModel();
    await repository.save(owner);
    await repository.save(model);

    const result = repository.save(
      languageModel({
        ...model,
        name: 'gpt-next',
        aliases: [...model.aliases, shared],
      }),
    );

    await expect(result).rejects.toBeInstanceOf(ModelAliasAlreadyExistsError);
    await expect(result).rejects.toMatchObject({
      metadata: { aliases: [shared] },
    });
    expect((await reload(owner)).aliases).toEqual([shared]);
    const unchanged = await reload(model);
    expect(unchanged.name).toBe(model.name);
    expect(unchanged.aliases).toEqual(model.aliases);
  });

  it('makes a concurrent claim of the same new alias wait for the first one and fail', async () => {
    const contested = `contested-${randomUUID()}`;
    const [first, second] = [languageModel(), languageModel()];
    await repository.save(first);
    await repository.save(second);
    const claim = (model: LanguageModel) =>
      repository.save(
        languageModel({ ...model, aliases: [...model.aliases, contested] }),
      );

    let commitFirst!: () => void;
    let firstClaimed!: () => void;
    const claimedByFirst = new Promise<void>((resolve) => {
      firstClaimed = resolve;
    });
    const firstTransaction = txHost.withTransaction(async () => {
      await claim(first);
      firstClaimed();
      await new Promise<void>((resolve) => {
        commitFirst = resolve;
      });
    });
    await claimedByFirst;
    const secondClaim = claim(second);
    // Without serialization the second claim would pass its check against
    // the still uncommitted first claim and be saved within this window.
    await new Promise((resolve) => setTimeout(resolve, 300));
    commitFirst();
    await firstTransaction;

    await expect(secondClaim).rejects.toBeInstanceOf(
      ModelAliasAlreadyExistsError,
    );
    expect((await reload(first)).aliases).toContain(contested);
    expect((await reload(second)).aliases).not.toContain(contested);
  });
});
