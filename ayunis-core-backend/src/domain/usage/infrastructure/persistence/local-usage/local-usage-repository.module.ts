import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsageRecord } from './schema/usage.record';
import { LocalUsageRepository } from './local-usage.repository';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { UsageMapper } from './mappers/usage.mapper';
import { UsageQueryMapper } from './mappers/usage-query.mapper';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';

@Module({
  imports: [TypeOrmModule.forFeature([UsageRecord, UserRecord, ApiKeyRecord])],
  providers: [
    LocalUsageRepository,
    UsageMapper,
    UsageQueryMapper,
    {
      provide: UsageRepository,
      useClass: LocalUsageRepository,
    },
  ],
  exports: [
    LocalUsageRepository,
    UsageMapper,
    UsageQueryMapper,
    UsageRepository,
  ],
})
export class LocalUsageRepositoryModule {}
