import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReleaseNoteInstantOpenRecord } from './schema/release-note-instant-open.record';
import { ReleaseNoteReadRecord } from './schema/release-note-read.record';
import { ReleaseNoteRecord } from './schema/release-note.record';
import { LocalReleaseNotesRepository } from './local-release-notes.repository';
import { ReleaseNoteMapper } from './mappers/release-note.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ReleaseNoteRecord,
      ReleaseNoteReadRecord,
      ReleaseNoteInstantOpenRecord,
    ]),
  ],
  providers: [LocalReleaseNotesRepository, ReleaseNoteMapper],
  exports: [LocalReleaseNotesRepository],
})
export class LocalReleaseNotesRepositoryModule {}
