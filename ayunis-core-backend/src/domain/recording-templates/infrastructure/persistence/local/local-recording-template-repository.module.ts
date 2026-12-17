import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecordingTemplateDefaultRepository } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import { LocalRecordingTemplateDefaultRepository } from './local-recording-template-default.repository';
import { LocalRecordingTemplateRepository } from './local-recording-template.repository';
import { RecordingTemplateDefaultMapper } from './mappers/recording-template-default.mapper';
import { RecordingTemplateMapper } from './mappers/recording-template.mapper';
import { RecordingTemplateDefaultRecord } from './schema/recording-template-default.record';
import { RecordingTemplateRecord } from './schema/recording-template.record';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecordingTemplateRecord,
      RecordingTemplateDefaultRecord,
    ]),
  ],
  providers: [
    RecordingTemplateMapper,
    RecordingTemplateDefaultMapper,
    {
      provide: RecordingTemplateRepository,
      useClass: LocalRecordingTemplateRepository,
    },
    {
      provide: RecordingTemplateDefaultRepository,
      useClass: LocalRecordingTemplateDefaultRepository,
    },
  ],
  exports: [RecordingTemplateRepository, RecordingTemplateDefaultRepository],
})
export class LocalRecordingTemplateRepositoryModule {}
