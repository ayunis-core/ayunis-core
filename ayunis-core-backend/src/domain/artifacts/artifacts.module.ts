import { forwardRef, Module } from '@nestjs/common';
import { ArtifactsController } from './presenters/http/artifacts.controller';
import { ArtifactsRepository } from './application/ports/artifacts-repository.port';
import { SpreadsheetExportPort } from './application/ports/spreadsheet-export.port';
import { LocalArtifactsRepositoryModule } from './infrastructure/persistence/local/local-artifacts-repository.module';
import { LocalArtifactsRepository } from './infrastructure/persistence/local/local-artifacts.repository';
import { ArtifactDatasetsRepository } from './application/ports/artifact-datasets-repository.port';
import { LocalArtifactDatasetsRepository } from './infrastructure/persistence/local/local-artifact-datasets.repository';
import { ArtifactDatasetBindingService } from './application/services/artifact-dataset-binding.service';
import { ArtifactImagesRepository } from './application/ports/artifact-images-repository.port';
import { LocalArtifactImagesRepository } from './infrastructure/persistence/local/local-artifact-images.repository';
import { ArtifactImageBindingService } from './application/services/artifact-image-binding.service';
import { XlsxSpreadsheetExportService } from 'src/domain/artifacts/infrastructure/adapters/export/xlsx-spreadsheet-export.service';
import { ArtifactDtoMapper } from './presenters/http/mappers/artifact-dto.mapper';
import { ArtifactDataDtoMapper } from './presenters/http/mappers/artifact-data-dto.mapper';
import { ThreadsModule } from 'src/domain/threads/threads.module';
import { DocumentsModule } from 'src/domain/documents/documents.module';
import { LetterheadsModule } from 'src/domain/letterheads/letterheads.module';
import { StorageModule } from 'src/domain/storage/storage.module';
import { ThreadPiiMasksModule } from 'src/domain/thread-pii-masks/thread-pii-masks.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';

// Use cases
import { CreateArtifactUseCase } from './application/use-cases/create-artifact/create-artifact.use-case';
import { UpdateArtifactUseCase } from './application/use-cases/update-artifact/update-artifact.use-case';
import { FindArtifactsByThreadUseCase } from './application/use-cases/find-artifacts-by-thread/find-artifacts-by-thread.use-case';
import { FindArtifactsByWorkspaceUseCase } from './application/use-cases/find-artifacts-by-workspace/find-artifacts-by-workspace.use-case';
import { FindArtifactWithVersionsUseCase } from './application/use-cases/find-artifact-with-versions/find-artifact-with-versions.use-case';
import { RevertArtifactUseCase } from './application/use-cases/revert-artifact/revert-artifact.use-case';
import { ExportArtifactUseCase } from './application/use-cases/export-artifact/export-artifact.use-case';
import { ApplyEditsToArtifactUseCase } from './application/use-cases/apply-edits-to-artifact/apply-edits-to-artifact.use-case';
import { ApplyDeckOperationsUseCase } from './application/use-cases/apply-deck-operations/apply-deck-operations.use-case';
import { FindArtifactDataUseCase } from './application/use-cases/find-artifact-data/find-artifact-data.use-case';
import { FindArtifactImageUseCase } from './application/use-cases/find-artifact-image/find-artifact-image.use-case';
import { FindSpreadsheetValuesUseCase } from './application/use-cases/find-spreadsheet-values/find-spreadsheet-values.use-case';

@Module({
  imports: [
    LocalArtifactsRepositoryModule,
    DocumentsModule,
    forwardRef(() => ThreadsModule),
    LetterheadsModule,
    StorageModule,
    ThreadPiiMasksModule,
    WorkspacesModule,
  ],
  controllers: [ArtifactsController],
  providers: [
    {
      provide: ArtifactsRepository,
      useExisting: LocalArtifactsRepository,
    },
    {
      provide: ArtifactDatasetsRepository,
      useExisting: LocalArtifactDatasetsRepository,
    },
    {
      provide: ArtifactImagesRepository,
      useExisting: LocalArtifactImagesRepository,
    },
    {
      provide: SpreadsheetExportPort,
      useClass: XlsxSpreadsheetExportService,
    },
    // Use cases
    CreateArtifactUseCase,
    UpdateArtifactUseCase,
    ApplyEditsToArtifactUseCase,
    ApplyDeckOperationsUseCase,
    FindArtifactsByThreadUseCase,
    FindArtifactsByWorkspaceUseCase,
    FindArtifactWithVersionsUseCase,
    RevertArtifactUseCase,
    ExportArtifactUseCase,
    FindArtifactDataUseCase,
    FindArtifactImageUseCase,
    FindSpreadsheetValuesUseCase,
    ArtifactDatasetBindingService,
    ArtifactImageBindingService,
    // Mappers
    ArtifactDtoMapper,
    ArtifactDataDtoMapper,
  ],
  exports: [
    FindArtifactsByThreadUseCase,
    FindArtifactsByWorkspaceUseCase,
    FindArtifactWithVersionsUseCase,
    CreateArtifactUseCase,
    UpdateArtifactUseCase,
    ApplyEditsToArtifactUseCase,
    ApplyDeckOperationsUseCase,
    FindSpreadsheetValuesUseCase,
  ],
})
export class ArtifactsModule {}
