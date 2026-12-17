import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { CreateArtifactCommand } from './create-artifact.command';
import {
  Artifact,
  DeckArtifact,
  DiagramArtifact,
  DocumentArtifact,
  JsxArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ContextService } from 'src/common/context/services/context.service';
import { prepareContentForWrite } from 'src/domain/artifacts/application/util/prepare-content-for-write.util';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { FindLetterheadUseCase } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.use-case';
import { FindLetterheadQuery } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.query';
import { UnexpectedArtifactError } from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactContentTooLargeError } from 'src/domain/artifacts/domain/artifact-content.errors';
import { ARTIFACT_MAX_CONTENT_LENGTH } from 'src/domain/artifacts/domain/artifacts.constants';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ArtifactDatasetBindingService } from 'src/domain/artifacts/application/services/artifact-dataset-binding.service';
import { ArtifactDatasetsRepository } from 'src/domain/artifacts/application/ports/artifact-datasets-repository.port';
import { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import { ArtifactImageBindingService } from 'src/domain/artifacts/application/services/artifact-image-binding.service';
import type { ArtifactDatasetChanges } from 'src/domain/artifacts/application/models/artifact-dataset-binding.model';
import type { ArtifactImageChanges } from 'src/domain/artifacts/application/models/artifact-image-binding.model';

@Injectable()
export class CreateArtifactUseCase {
  private readonly logger = new Logger(CreateArtifactUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly findLetterheadUseCase: FindLetterheadUseCase,
    private readonly datasetBinding: ArtifactDatasetBindingService,
    private readonly datasetsRepository: ArtifactDatasetsRepository,
    private readonly imageBinding: ArtifactImageBindingService,
    private readonly imagesRepository: ArtifactImagesRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(command: CreateArtifactCommand): Promise<Artifact> {
    this.logger.log({ type: command.type }, 'Creating artifact');

    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const content = prepareContentForWrite(command.type, command.content);
    this.validateContentLength(content);

    await this.findThreadUseCase.execute(new FindThreadQuery(command.threadId));

    if (command.type === ArtifactType.DOCUMENT && command.letterheadId) {
      await this.findLetterheadUseCase.execute(
        new FindLetterheadQuery({ letterheadId: command.letterheadId }),
      );
    }

    const artifact = this.buildArtifact(command, userId);
    const datasets = await this.datasetBinding.prepareForNewArtifact(
      artifact,
      userId,
      { bindings: command.datasets },
    );
    const images = await this.imageBinding.stage(artifact, orgId, {
      bindings: command.images,
    });
    const version = new ArtifactVersion({
      artifactId: artifact.id,
      versionNumber: 1,
      content,
      authorType: command.authorType,
      authorId: command.authorType === AuthorType.USER ? userId : null,
      datasetNames: datasets.datasetNames,
    });
    return this.imageBinding.commit(artifact.id, images, async (prepare) =>
      this.save({
        artifact,
        version,
        datasetChanges: datasets.changes,
        imageChanges: await prepare(),
      }),
    );
  }

  // The images were uploaded before: an upload can't join the transaction.
  @Transactional()
  private async save(params: {
    artifact: Artifact;
    version: ArtifactVersion;
    datasetChanges?: ArtifactDatasetChanges;
    imageChanges?: ArtifactImageChanges;
  }): Promise<Artifact> {
    const { artifact, version } = params;
    const createdArtifact = await this.artifactsRepository.create(artifact);
    await this.artifactsRepository.addVersion(version);
    if (params.datasetChanges) {
      await this.datasetsRepository.applyChanges(
        createdArtifact.id,
        params.datasetChanges,
      );
    }
    if (params.imageChanges) {
      await this.imagesRepository.applyChanges(
        createdArtifact.id,
        params.imageChanges,
      );
    }
    return this.withVersion(createdArtifact, version);
  }

  private validateContentLength(content: string): void {
    if (content.length > ARTIFACT_MAX_CONTENT_LENGTH) {
      throw new ArtifactContentTooLargeError(
        content.length,
        ARTIFACT_MAX_CONTENT_LENGTH,
      );
    }
  }

  private buildArtifact(
    command: CreateArtifactCommand,
    userId: UUID,
  ): Artifact {
    const base = {
      threadId: command.threadId,
      userId,
      title: command.title,
      currentVersionNumber: 1,
    };
    switch (command.type) {
      case ArtifactType.DOCUMENT:
        return new DocumentArtifact({
          ...base,
          letterheadId: command.letterheadId ?? null,
        });
      case ArtifactType.DIAGRAM:
        return new DiagramArtifact(base);
      case ArtifactType.SPREADSHEET:
        return new SpreadsheetArtifact(base);
      case ArtifactType.JSX:
        return new JsxArtifact(base);
      case ArtifactType.DECK:
        return new DeckArtifact(base);
    }
  }

  private withVersion(artifact: Artifact, version: ArtifactVersion): Artifact {
    const base = {
      id: artifact.id,
      threadId: artifact.threadId,
      userId: artifact.userId,
      title: artifact.title,
      currentVersionNumber: artifact.currentVersionNumber,
      versions: [version],
      createdAt: artifact.createdAt,
      updatedAt: artifact.updatedAt,
    };
    if (artifact instanceof DocumentArtifact) {
      return new DocumentArtifact({
        ...base,
        letterheadId: artifact.letterheadId,
      });
    }
    if (artifact instanceof SpreadsheetArtifact) {
      return new SpreadsheetArtifact(base);
    }
    if (artifact instanceof JsxArtifact) {
      return new JsxArtifact(base);
    }
    if (artifact instanceof DeckArtifact) {
      return new DeckArtifact(base);
    }
    return new DiagramArtifact(base);
  }
}
