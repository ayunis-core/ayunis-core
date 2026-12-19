import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArtifactRecord } from './schema/artifact.record';
import { DocumentArtifactRecord } from './schema/document-artifact.record';
import { DiagramArtifactRecord } from './schema/diagram-artifact.record';
import { SpreadsheetArtifactRecord } from './schema/spreadsheet-artifact.record';
import { JsxArtifactRecord } from './schema/jsx-artifact.record';
import { ArtifactVersionRecord } from './schema/artifact-version.record';
import { LocalArtifactsRepository } from './local-artifacts.repository';
import { ArtifactMapper } from './mappers/artifact.mapper';
import { ArtifactVersionMapper } from './mappers/artifact-version.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ArtifactRecord,
      DocumentArtifactRecord,
      DiagramArtifactRecord,
      SpreadsheetArtifactRecord,
      JsxArtifactRecord,
      ArtifactVersionRecord,
    ]),
  ],
  providers: [LocalArtifactsRepository, ArtifactMapper, ArtifactVersionMapper],
  exports: [LocalArtifactsRepository],
})
export class LocalArtifactsRepositoryModule {}
