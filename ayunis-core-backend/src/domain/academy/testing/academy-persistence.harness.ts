import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AcademyChapterConfirmationRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-chapter-confirmation.record';
import { AcademyCompletionRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-completion.record';
import { AcademyExternalTrainingRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-external-training.record';
import { AcademyModuleViewTimeRecord } from 'src/domain/academy/infrastructure/persistence/local/schema/academy-module-view-time.record';

const baseColumns = {
  id: { type: 'uuid', primary: true },
  createdAt: { type: 'timestamp', createDate: true },
  updatedAt: { type: 'timestamp', updateDate: true },
  userId: { type: 'uuid' },
} as const;

// The learner tables without their foreign keys, so specs need no users or
// chapters rows.
const confirmationSchema = new EntitySchema<AcademyChapterConfirmationRecord>({
  name: 'AcademyChapterConfirmationRecord',
  target: AcademyChapterConfirmationRecord,
  tableName: 'academy_chapter_confirmations',
  columns: {
    ...baseColumns,
    chapterId: { type: 'uuid' },
    confirmedAt: { type: 'timestamp' },
  },
  uniques: [{ columns: ['userId', 'chapterId'] }],
});

const completionSchema = new EntitySchema<AcademyCompletionRecord>({
  name: 'AcademyCompletionRecord',
  target: AcademyCompletionRecord,
  tableName: 'academy_completion',
  columns: {
    ...baseColumns,
    completedAt: { type: 'timestamp' },
  },
  uniques: [{ columns: ['userId'] }],
});

const externalTrainingSchema = new EntitySchema<AcademyExternalTrainingRecord>({
  name: 'AcademyExternalTrainingRecord',
  target: AcademyExternalTrainingRecord,
  tableName: 'academy_external_trainings',
  columns: {
    ...baseColumns,
    completedAt: { type: 'timestamp' },
    recordedByUserId: { type: 'uuid', nullable: true },
  },
  uniques: [{ columns: ['userId'] }],
});

const viewTimeSchema = new EntitySchema<AcademyModuleViewTimeRecord>({
  name: 'AcademyModuleViewTimeRecord',
  target: AcademyModuleViewTimeRecord,
  tableName: 'academy_module_view_times',
  columns: {
    ...baseColumns,
    courseModuleId: { type: 'uuid' },
    visibleSeconds: { type: 'double precision', default: 0 },
    lastHeartbeatAt: { type: 'timestamptz' },
  },
  uniques: [{ columns: ['userId', 'courseModuleId'] }],
});

export interface AcademyPersistenceHarness {
  readonly dataSource: DataSource;
  readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  destroy(): Promise<void>;
}

export async function createAcademyPersistenceHarness(): Promise<AcademyPersistenceHarness> {
  const schemaName = `academy_${randomUUID().replaceAll('-', '')}`;
  const dataSource = new DataSource({
    ...(typeormConfigRaw as PostgresConnectionOptions),
    schema: schemaName,
    entities: [
      confirmationSchema,
      completionSchema,
      externalTrainingSchema,
      viewTimeSchema,
    ],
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
  const txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
    ...adapter.optionsFactory(dataSource),
    connectionName: undefined,
    enableTransactionProxy: false,
    defaultTxOptions: {},
    extraProviderTokens: [],
  });

  return {
    dataSource,
    txHost,
    async destroy(): Promise<void> {
      if (!dataSource.isInitialized) return;
      const runner = dataSource.createQueryRunner();
      await runner.dropSchema(schemaName, true, true);
      await runner.release();
      await dataSource.destroy();
    },
  };
}
