import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { LocalRecordingRepository } from './local-recording.repository';
import { LocalRecordingSpeakerNameRepository } from './local-recording-speaker-name.repository';
import { LocalRecordingSummaryRepository } from './local-recording-summary.repository';
import { RecordingMapper } from './mappers/recording.mapper';
import { RecordingSummaryMapper } from './mappers/recording-summary.mapper';
import { RecordingRecord } from './schema/recording.record';
import { RecordingSpeakerNameRecord } from './schema/recording-speaker-name.record';
import { RecordingSummaryRecord } from './schema/recording-summary.record';
import { SourceRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source.record';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecordingRecord,
      RecordingSummaryRecord,
      RecordingSpeakerNameRecord,
      SourceRecord,
    ]),
  ],
  providers: [
    RecordingMapper,
    RecordingSummaryMapper,
    { provide: RecordingRepository, useClass: LocalRecordingRepository },
    {
      provide: RecordingSummaryRepository,
      useClass: LocalRecordingSummaryRepository,
    },
    {
      provide: RecordingSpeakerNameRepository,
      useClass: LocalRecordingSpeakerNameRepository,
    },
  ],
  exports: [
    RecordingRepository,
    RecordingSummaryRepository,
    RecordingSpeakerNameRepository,
  ],
})
export class LocalRecordingRepositoryModule {}
