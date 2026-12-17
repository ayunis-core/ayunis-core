import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import { LocalRecordingTemplateRepository } from './local-recording-template.repository';
import { RecordingTemplateMapper } from './mappers/recording-template.mapper';
import { RecordingTemplateRecord } from './schema/recording-template.record';

@Module({
  imports: [TypeOrmModule.forFeature([RecordingTemplateRecord])],
  providers: [
    RecordingTemplateMapper,
    {
      provide: RecordingTemplateRepository,
      useClass: LocalRecordingTemplateRepository,
    },
  ],
  exports: [RecordingTemplateRepository],
})
export class LocalRecordingTemplateRepositoryModule {}
