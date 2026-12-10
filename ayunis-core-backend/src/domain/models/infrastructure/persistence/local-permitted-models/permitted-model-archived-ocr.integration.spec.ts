import { randomUUID, type UUID } from 'crypto';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ModelType } from 'src/domain/models/domain/value-objects/model-type.enum';
import { PermittedModelScope } from 'src/domain/models/domain/value-objects/permitted-model-scope.enum';
import { LocalPermittedModelsRepository } from './local-permitted-models.repository';
import { PermittedModelRecord } from './schema/permitted-model.record';
import type { PermittedModelFinder } from './permitted-model-finder';

const catalogModelSchema = new EntitySchema<{
  id: UUID;
  type: ModelType;
  isArchived: boolean;
}>({
  name: 'CatalogModel',
  tableName: 'models',
  columns: {
    id: { type: 'varchar', primary: true },
    type: { type: 'varchar' },
    isArchived: { type: 'boolean' },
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
    scope: { type: 'varchar' },
  },
  relations: {
    model: {
      type: 'many-to-one',
      target: 'CatalogModel',
      joinColumn: { name: 'modelId' },
    },
  },
});

describe('Removing the permits of archived OCR models', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalPermittedModelsRepository;

  async function aGrant(
    orgId: UUID,
    type: ModelType,
    isArchived: boolean,
  ): Promise<UUID> {
    const id = randomUUID();
    const modelId = randomUUID();
    await db
      .getRepository('CatalogModel')
      .insert({ id: modelId, type, isArchived });
    await db.getRepository(PermittedModelRecord).insert({
      id,
      orgId,
      modelId,
      scope: PermittedModelScope.ORG,
    });
    return id;
  }

  const grantsOf = async (orgId: UUID) =>
    (await db.getRepository(PermittedModelRecord).findBy({ orgId })).map(
      (grant) => grant.id,
    );

  beforeAll(async () => {
    schema = `ayc2451_archived_ocr_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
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

  it("removes only the org's permits of archived OCR models", async () => {
    const orgId = randomUUID();
    const otherOrgId = randomUUID();
    await aGrant(orgId, ModelType.OCR, true);
    const activeOcr = await aGrant(orgId, ModelType.OCR, false);
    const archivedLanguage = await aGrant(orgId, ModelType.LANGUAGE, true);
    const otherOrgArchivedOcr = await aGrant(otherOrgId, ModelType.OCR, true);

    await repository.deleteArchivedOcr(orgId);

    expect(await grantsOf(orgId)).toEqual(
      expect.arrayContaining([activeOcr, archivedLanguage]),
    );
    expect(await grantsOf(orgId)).toHaveLength(2);
    expect(await grantsOf(otherOrgId)).toEqual([otherOrgArchivedOcr]);
  });
});
