import { randomUUID } from 'crypto';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactVersionConflictError } from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactDataset } from 'src/domain/artifacts/domain/artifact-dataset.entity';
import { ArtifactDatasetOrigin } from 'src/domain/artifacts/domain/value-objects/artifact-dataset-origin.enum';
import { LocalArtifactsRepository } from 'src/domain/artifacts/infrastructure/persistence/local/local-artifacts.repository';
import { LocalArtifactDatasetsRepository } from 'src/domain/artifacts/infrastructure/persistence/local/local-artifact-datasets.repository';
import { ArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact.record';
import { DocumentArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/document-artifact.record';
import { ArtifactVersionRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-version.record';
import { ArtifactDatasetRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-dataset.record';
import { ArtifactMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact.mapper';
import { ArtifactVersionMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-version.mapper';
import { ArtifactDatasetMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-dataset.mapper';

const artifactSchema = new EntitySchema<
  ArtifactRecord & Pick<DocumentArtifactRecord, 'letterheadId'>
>({
  name: 'ArtifactRecord',
  target: ArtifactRecord,
  tableName: 'artifacts',
  columns: {
    id: { type: 'uuid', primary: true },
    currentVersionNumber: { type: Number },
    letterheadId: { type: 'uuid', nullable: true },
    updatedAt: { type: 'timestamp', updateDate: true },
  },
});
const documentSchema = new EntitySchema<DocumentArtifactRecord>({
  name: 'DocumentArtifactRecord',
  target: DocumentArtifactRecord,
  tableName: 'artifacts',
  columns: artifactSchema.options.columns,
});
const versionSchema = new EntitySchema<ArtifactVersionRecord>({
  name: 'ArtifactVersionRecord',
  target: ArtifactVersionRecord,
  tableName: 'versions',
  columns: {
    id: { type: 'uuid', primary: true },
    artifactId: { type: 'uuid' },
    versionNumber: { type: Number },
    content: { type: String },
    authorType: { type: String },
    authorId: { type: 'uuid', nullable: true },
    datasetNames: { type: 'jsonb', nullable: true },
    createdAt: { type: 'timestamp', createDate: true },
  },
});
const datasetSchema = new EntitySchema<ArtifactDatasetRecord>({
  name: 'ArtifactDatasetRecord',
  target: ArtifactDatasetRecord,
  tableName: 'artifact_datasets',
  columns: {
    id: { type: 'varchar', primary: true },
    artifactId: { type: 'varchar' },
    name: { type: 'varchar' },
    origin: { type: 'varchar' },
    columns: { type: 'jsonb', nullable: true },
    rows: { type: 'jsonb', nullable: true },
    spreadsheetArtifactId: { type: 'varchar', nullable: true },
    rowCount: { type: 'integer', nullable: true },
    sizeBytes: { type: 'integer' },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
  },
  uniques: [{ columns: ['artifactId', 'name'] }],
});

describe('Artifact version transaction', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalArtifactsRepository;
  let artifactId: ReturnType<typeof randomUUID>;
  let letterheadId: ReturnType<typeof randomUUID>;

  beforeAll(async () => {
    schema = `ayc496_artifacts_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [artifactSchema, documentSchema, versionSchema, datasetSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    await configureRepository();
  }, 30_000);

  async function configureRepository(): Promise<void> {
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    const txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(db),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
    const module = await Test.createTestingModule({
      providers: [
        LocalArtifactsRepository,
        LocalArtifactDatasetsRepository,
        ArtifactVersionMapper,
        ArtifactDatasetMapper,
        { provide: ArtifactMapper, useValue: {} },
        {
          provide: getRepositoryToken(ArtifactRecord),
          useValue: db.getRepository(ArtifactRecord),
        },
        {
          provide: getRepositoryToken(DocumentArtifactRecord),
          useValue: db.getRepository(DocumentArtifactRecord),
        },
        {
          provide: getRepositoryToken(ArtifactVersionRecord),
          useValue: db.getRepository(ArtifactVersionRecord),
        },
        {
          provide: getRepositoryToken(ArtifactDatasetRecord),
          useValue: db.getRepository(ArtifactDatasetRecord),
        },
        { provide: TransactionHost, useValue: txHost },
      ],
    }).compile();
    repository = module.get(LocalArtifactsRepository);
  }

  beforeEach(async () => {
    artifactId = randomUUID();
    letterheadId = randomUUID();
    await db
      .getRepository(artifactSchema)
      .insert({ id: artifactId, currentVersionNumber: 1, letterheadId });
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  function version(): ArtifactVersion {
    return new ArtifactVersion({
      artifactId,
      versionNumber: 2,
      content: '<p>Municipal report</p>',
      authorType: AuthorType.USER,
    });
  }

  it('rolls back the inserted version when the expected artifact version is stale', async () => {
    await expect(
      repository.addVersionAndUpdateArtifact({
        version: version(),
        expectedCurrentVersionNumber: 0,
      }),
    ).rejects.toBeInstanceOf(ArtifactVersionConflictError);
    expect(
      await db.getRepository(ArtifactVersionRecord).countBy({ artifactId }),
    ).toBe(0);
    expect(
      await db.getRepository(ArtifactRecord).findOneBy({ id: artifactId }),
    ).toMatchObject({ currentVersionNumber: 1 });
  });

  it('commits the version and artifact pointer together', async () => {
    await repository.addVersionAndUpdateArtifact({
      version: version(),
      expectedCurrentVersionNumber: 1,
    });
    expect(
      await db.getRepository(ArtifactVersionRecord).countBy({ artifactId }),
    ).toBe(1);
    expect(
      await db.getRepository(ArtifactRecord).findOneBy({ id: artifactId }),
    ).toMatchObject({ currentVersionNumber: 2 });
  });
  it('preserves an omitted letterhead and clears an explicitly null letterhead', async () => {
    await repository.addVersionAndUpdateArtifact({
      version: version(),
      expectedCurrentVersionNumber: 1,
    });
    expect(
      await db.getRepository(artifactSchema).findOneBy({ id: artifactId }),
    ).toMatchObject({ letterheadId });
    await repository.addVersionAndUpdateArtifact({
      version: new ArtifactVersion({
        artifactId,
        versionNumber: 3,
        content: '<p>Updated report</p>',
        authorType: AuthorType.USER,
      }),
      expectedCurrentVersionNumber: 2,
      letterheadId: null,
    });
    expect(
      await db.getRepository(artifactSchema).findOneBy({ id: artifactId }),
    ).toMatchObject({ letterheadId: null, currentVersionNumber: 3 });
  });

  it('preserves the letterhead and rolls back the version on a stale document update', async () => {
    await expect(
      repository.addVersionAndUpdateArtifact({
        version: version(),
        expectedCurrentVersionNumber: 0,
        letterheadId: null,
      }),
    ).rejects.toBeInstanceOf(ArtifactVersionConflictError);
    expect(
      await db.getRepository(artifactSchema).findOneBy({ id: artifactId }),
    ).toMatchObject({ letterheadId, currentVersionNumber: 1 });
    expect(
      await db.getRepository(ArtifactVersionRecord).countBy({ artifactId }),
    ).toBe(0);
  });

  describe('datasets', () => {
    function dataset(name: string, rows: (string | number)[][]) {
      return ArtifactDataset.copy({
        artifactId,
        name,
        origin: ArtifactDatasetOrigin.INLINE,
        columns: ['Standort', 'Wartezeit'],
        rows,
      });
    }

    async function storedDatasets() {
      return db.getRepository(ArtifactDatasetRecord).find({
        where: { artifactId },
        order: { name: 'ASC' },
      });
    }

    async function bindInitialDataset(): Promise<void> {
      await repository.addVersionAndUpdateArtifact({
        version: version(),
        expectedCurrentVersionNumber: 1,
        datasetChanges: {
          upserts: [dataset('alt', [['Rathaus', 12]])],
          removals: [],
        },
      });
    }

    it('writes dataset replacements and removals with the version', async () => {
      await bindInitialDataset();

      await repository.addVersionAndUpdateArtifact({
        version: new ArtifactVersion({
          artifactId,
          versionNumber: 3,
          content: 'export default function App() {}',
          authorType: AuthorType.ASSISTANT,
          datasetNames: ['wartezeiten'],
        }),
        expectedCurrentVersionNumber: 2,
        datasetChanges: {
          upserts: [dataset('wartezeiten', [['Bürgerbüro Nord', 7]])],
          removals: ['alt'],
        },
      });

      expect(await storedDatasets()).toEqual([
        expect.objectContaining({
          name: 'wartezeiten',
          rows: [['Bürgerbüro Nord', 7]],
        }),
      ]);
      expect(
        await db
          .getRepository(ArtifactVersionRecord)
          .findOneBy({ artifactId, versionNumber: 3 }),
      ).toMatchObject({ datasetNames: ['wartezeiten'] });
    });

    it('replaces the dataset of the same name instead of adding a second one', async () => {
      await bindInitialDataset();

      await repository.addVersionAndUpdateArtifact({
        version: new ArtifactVersion({
          artifactId,
          versionNumber: 3,
          content: 'export default function App() {}',
          authorType: AuthorType.ASSISTANT,
        }),
        expectedCurrentVersionNumber: 2,
        datasetChanges: {
          upserts: [dataset('alt', [['Rathaus', 9]])],
          removals: [],
        },
      });

      expect(await storedDatasets()).toEqual([
        expect.objectContaining({ name: 'alt', rows: [['Rathaus', 9]] }),
      ]);
    });

    it('keeps the datasets unchanged when the version write conflicts', async () => {
      await bindInitialDataset();

      await expect(
        repository.addVersionAndUpdateArtifact({
          version: new ArtifactVersion({
            artifactId,
            versionNumber: 3,
            content: 'export default function App() {}',
            authorType: AuthorType.ASSISTANT,
          }),
          expectedCurrentVersionNumber: 1,
          datasetChanges: {
            upserts: [dataset('neu', [['Rathaus', 1]])],
            removals: ['alt'],
          },
        }),
      ).rejects.toBeInstanceOf(ArtifactVersionConflictError);

      expect(await storedDatasets()).toEqual([
        expect.objectContaining({ name: 'alt', rows: [['Rathaus', 12]] }),
      ]);
    });
  });
});
