import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { PlatformConfigRepositoryPort } from 'src/iam/platform-config/application/ports/platform-config.repository.port';
import type { PlatformConfigKey } from 'src/iam/platform-config/domain/platform-config-keys.enum';
import { PlatformConfig } from 'src/iam/platform-config/domain/platform-config.entity';
import { PlatformConfigRecord } from './schema/platform-config.record';

@Injectable()
export class PlatformConfigRepository extends PlatformConfigRepositoryPort {
  constructor(
    @InjectRepository(PlatformConfigRecord)
    private readonly repository: Repository<PlatformConfigRecord>,
    private readonly dataSource: DataSource,
  ) {
    super();
  }

  async get(key: PlatformConfigKey): Promise<PlatformConfig | null> {
    const record = await this.repository.findOne({ where: { key } });

    if (!record) {
      return null;
    }

    return new PlatformConfig({ key: record.key, value: record.value });
  }

  async set(key: PlatformConfigKey, value: string): Promise<void> {
    await this.repository.upsert({ key, value }, ['key']);
  }

  async setMany(entries: Map<PlatformConfigKey, string | null>): Promise<void> {
    if (entries.size === 0) {
      return;
    }

    const rows: { key: PlatformConfigKey; value: string }[] = [];
    const removedKeys: PlatformConfigKey[] = [];
    for (const [key, value] of entries) {
      if (value === null) {
        removedKeys.push(key);
      } else {
        rows.push({ key, value });
      }
    }

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(PlatformConfigRecord);
      if (rows.length > 0) {
        await repo.upsert(rows, ['key']);
      }
      if (removedKeys.length > 0) {
        await repo.delete({ key: In(removedKeys) });
      }
    });
  }
}
