import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThreadRecord } from './schema/thread.record';
import { ThreadSourceAssignmentRecord } from './schema/thread-source-assignment.record';
import { ThreadKnowledgeBaseAssignmentRecord } from './schema/thread-knowledge-base-assignment.record';
import { ThreadCompactionRecord } from './schema/thread-compaction.record';
import { LocalThreadsRepository } from './local-threads.repository';
import { LocalThreadAssignmentsRepository } from './local-thread-assignments.repository';
import { LocalThreadCompactionsRepository } from './local-thread-compactions.repository';
import { ThreadCompactionMapper } from './mappers/thread-compaction.mapper';
import { GeneratedImageRecord } from './schema/generated-image.record';
import { LocalGeneratedImagesRepository } from './local-generated-images.repository';
import { LocalMessagesRepositoryModule } from 'src/domain/messages/infrastructure/persistence/local/local-messages-repository.module';
import { ThreadMapper } from './mappers/thread.mapper';
import { ThreadSourceAssignmentMapper } from './mappers/thread-source-assignment.mapper';
import { ThreadKnowledgeBaseAssignmentMapper } from './mappers/thread-knowledge-base-assignment.mapper';
import { GeneratedImageMapper } from './mappers/generated-image.mapper';
import { LocalPermittedModelsRepositoryModule } from 'src/domain/models/infrastructure/persistence/local-permitted-models/local-permitted-models-repository.module';
import { LocalSourceRepositoryModule } from 'src/domain/sources/infrastructure/persistence/local/local-source-repository.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ThreadRecord,
      ThreadSourceAssignmentRecord,
      ThreadKnowledgeBaseAssignmentRecord,
      ThreadCompactionRecord,
      GeneratedImageRecord,
    ]),
    LocalMessagesRepositoryModule,
    LocalPermittedModelsRepositoryModule,
    LocalSourceRepositoryModule,
  ],
  providers: [
    LocalThreadsRepository,
    LocalThreadAssignmentsRepository,
    LocalThreadCompactionsRepository,
    LocalGeneratedImagesRepository,
    ThreadMapper,
    ThreadCompactionMapper,
    ThreadSourceAssignmentMapper,
    ThreadKnowledgeBaseAssignmentMapper,
    GeneratedImageMapper,
  ],
  exports: [
    LocalThreadsRepository,
    LocalThreadCompactionsRepository,
    LocalGeneratedImagesRepository,
    ThreadMapper,
    ThreadSourceAssignmentMapper,
    ThreadKnowledgeBaseAssignmentMapper,
    GeneratedImageMapper,
  ],
})
export class LocalThreadsRepositoryModule {}
