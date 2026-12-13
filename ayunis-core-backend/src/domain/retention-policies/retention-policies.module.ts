import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ThreadsModule } from 'src/domain/threads/threads.module';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { OrgRetentionPolicyRecord } from './infrastructure/persistence/postgres/schema/org-retention-policy.record';
import { RetentionPoliciesRepository } from 'src/domain/retention-policies/application/ports/retention-policies.repository.port';
import { PostgresRetentionPoliciesRepository } from './infrastructure/persistence/postgres/postgres-retention-policies.repository';
import { GetOrgRetentionPolicyUseCase } from './application/use-cases/get-org-retention-policy/get-org-retention-policy.use-case';
import { UpsertOrgRetentionPolicyUseCase } from './application/use-cases/upsert-org-retention-policy/upsert-org-retention-policy.use-case';
import { EnforceRetentionUseCase } from './application/use-cases/enforce-retention/enforce-retention.use-case';
import { RetentionCleanupTask } from './infrastructure/tasks/retention-cleanup.task';
import { RetentionPoliciesController } from './presenters/http/retention-policies.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrgRetentionPolicyRecord]),
    ThreadsModule,
    NotificationsModule,
  ],
  controllers: [RetentionPoliciesController],
  providers: [
    {
      provide: RetentionPoliciesRepository,
      useClass: PostgresRetentionPoliciesRepository,
    },
    GetOrgRetentionPolicyUseCase,
    UpsertOrgRetentionPolicyUseCase,
    EnforceRetentionUseCase,
    // Tasks
    RetentionCleanupTask,
  ],
  exports: [
    GetOrgRetentionPolicyUseCase,
    UpsertOrgRetentionPolicyUseCase,
    EnforceRetentionUseCase,
  ],
})
export class RetentionPoliciesModule {}
