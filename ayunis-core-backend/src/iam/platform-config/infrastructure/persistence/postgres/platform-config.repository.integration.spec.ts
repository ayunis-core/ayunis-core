import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { PlatformConfigRepository } from './platform-config.repository';
import { PlatformConfigRecord } from './schema/platform-config.record';

describe('PlatformConfigRepository.setMany', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: PlatformConfigRepository;

  beforeAll(async () => {
    schemaName = `platform_config_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [PlatformConfigRecord],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new PlatformConfigRepository(
      dataSource.getRepository(PlatformConfigRecord),
      dataSource,
    );
  }, 30_000);

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  it('removes keys set to null and writes the others, so a cleared price reads as unset', async () => {
    await repository.setMany(
      new Map<PlatformConfigKey, string | null>([
        [PlatformConfigKey.TRANSCRIPTION_EUR_PER_MINUTE, '0.006'],
        [PlatformConfigKey.OCR_EUR_PER_PAGE, '0.001'],
      ]),
    );

    await repository.setMany(
      new Map<PlatformConfigKey, string | null>([
        [PlatformConfigKey.TRANSCRIPTION_EUR_PER_MINUTE, null],
        [PlatformConfigKey.OCR_EUR_PER_PAGE, '0'],
      ]),
    );

    expect(
      await repository.get(PlatformConfigKey.TRANSCRIPTION_EUR_PER_MINUTE),
    ).toBeNull();
    expect(
      (await repository.get(PlatformConfigKey.OCR_EUR_PER_PAGE))?.value,
    ).toBe('0');
  });
});
