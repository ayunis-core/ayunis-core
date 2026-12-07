import { randomUUID, type UUID } from 'crypto';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { LocalPermittedModelsRepository } from './local-permitted-models.repository';
import { PermittedModelRecord } from './schema/permitted-model.record';
import type { PermittedModelFinder } from './permitted-model-finder';

const catalogModelSchema = new EntitySchema<{ id: UUID; type: ModelType }>({
  name: 'CatalogModel',
  tableName: 'models',
  columns: {
    id: { type: 'varchar', primary: true },
    type: { type: 'varchar' },
  },
});

const permittedModelSchema = new EntitySchema<PermittedModelRecord>({
  name: 'PermittedModelRecord',
  target: PermittedModelRecord,
  tableName: 'permitted_models',
  columns: {
    id: { type: 'varchar', primary: true },
    orgId: { type: 'varchar' },
    modelId: { type: 'varchar' },
    memoryAccess: { type: 'boolean', default: false },
    chatHistoryAccess: { type: 'boolean', default: false },
  },
  relations: {
    model: {
      type: 'many-to-one',
      target: 'CatalogModel',
      joinColumn: { name: 'modelId' },
    },
  },
});

describe('Memory access for all models of an organization', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalPermittedModelsRepository;

  const access = async (id: UUID) => {
    const { memoryAccess, chatHistoryAccess } = await db
      .getRepository(PermittedModelRecord)
      .findOneByOrFail({ id });
    return { memoryAccess, chatHistoryAccess };
  };

  async function aGrant(
    orgId: UUID,
    type: ModelType,
    enabled = false,
  ): Promise<UUID> {
    const id = randomUUID();
    const modelId = randomUUID();
    await db.getRepository('CatalogModel').insert({ id: modelId, type });
    await db.getRepository(PermittedModelRecord).insert({
      id,
      orgId,
      modelId,
      memoryAccess: enabled,
      chatHistoryAccess: enabled,
    });
    return id;
  }

  beforeAll(async () => {
    schema = `ayc2366_org_memory_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      // The update's subquery names the models table without a schema.
      extra: { options: `-c search_path=${schema}` },
      entities: [catalogModelSchema, permittedModelSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    repository = new LocalPermittedModelsRepository(
      db.getRepository(PermittedModelRecord),
      {} as never,
      {} as PermittedModelFinder,
      {} as TransactionHost<TransactionalAdapterTypeOrm>,
    );
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  it('switches memory and past-chat access on for every language model of the org', async () => {
    const orgId = randomUUID();
    const first = await aGrant(orgId, ModelType.LANGUAGE);
    const second = await aGrant(orgId, ModelType.LANGUAGE);

    await repository.setMemoryAccessForOrg(orgId, true);

    const on = { memoryAccess: true, chatHistoryAccess: true };
    expect(await access(first)).toEqual(on);
    expect(await access(second)).toEqual(on);
  });

  it('switches both off again, also where sales had turned them on', async () => {
    const orgId = randomUUID();
    const grant = await aGrant(orgId, ModelType.LANGUAGE, true);

    await repository.setMemoryAccessForOrg(orgId, false);

    expect(await access(grant)).toEqual({
      memoryAccess: false,
      chatHistoryAccess: false,
    });
  });

  it("leaves another organization's models and the org's embedding model alone", async () => {
    const orgId = randomUUID();
    const embedding = await aGrant(orgId, ModelType.EMBEDDING);
    const otherOrgs = await aGrant(randomUUID(), ModelType.LANGUAGE);

    await repository.setMemoryAccessForOrg(orgId, true);

    const off = { memoryAccess: false, chatHistoryAccess: false };
    expect(await access(embedding)).toEqual(off);
    expect(await access(otherOrgs)).toEqual(off);
  });
});
