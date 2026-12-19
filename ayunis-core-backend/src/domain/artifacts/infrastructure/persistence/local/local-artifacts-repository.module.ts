import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact.record';
import { DocumentArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/document-artifact.record';
import { DiagramArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/diagram-artifact.record';
import { SpreadsheetArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/spreadsheet-artifact.record';
import { JsxArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/jsx-artifact.record';
import { DeckArtifactRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/deck-artifact.record';
import { ArtifactVersionRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-version.record';
import { ArtifactDatasetRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-dataset.record';
import { ArtifactImageRecord } from 'src/domain/artifacts/infrastructure/persistence/local/schema/artifact-image.record';
import { LocalArtifactsRepository } from './local-artifacts.repository';
import { LocalArtifactDatasetsRepository } from './local-artifact-datasets.repository';
import { LocalArtifactImagesRepository } from './local-artifact-images.repository';
import { ArtifactMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact.mapper';
import { ArtifactVersionMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-version.mapper';
import { ArtifactDatasetMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-dataset.mapper';
import { ArtifactImageMapper } from 'src/domain/artifacts/infrastructure/persistence/local/mappers/artifact-image.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ArtifactRecord,
      DocumentArtifactRecord,
      DiagramArtifactRecord,
      SpreadsheetArtifactRecord,
      JsxArtifactRecord,
      DeckArtifactRecord,
      ArtifactVersionRecord,
      ArtifactDatasetRecord,
      ArtifactImageRecord,
    ]),
  ],
  providers: [
    LocalArtifactsRepository,
    LocalArtifactDatasetsRepository,
    LocalArtifactImagesRepository,
    ArtifactMapper,
    ArtifactVersionMapper,
    ArtifactDatasetMapper,
    ArtifactImageMapper,
  ],
  exports: [
    LocalArtifactsRepository,
    LocalArtifactDatasetsRepository,
    LocalArtifactImagesRepository,
  ],
})
export class LocalArtifactsRepositoryModule {}
