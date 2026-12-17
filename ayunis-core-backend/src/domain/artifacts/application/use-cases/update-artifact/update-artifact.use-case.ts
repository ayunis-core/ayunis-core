import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { UpdateArtifactCommand } from './update-artifact.command';
import {
  ArtifactExpectedVersionMismatchError,
  ArtifactNotFoundError,
  ArtifactLetterheadNotSupportedError,
  ArtifactTypeMismatchError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactContentTooLargeError } from 'src/domain/artifacts/domain/artifact-content.errors';
import { ARTIFACT_MAX_CONTENT_LENGTH } from 'src/domain/artifacts/domain/artifacts.constants';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import {
  Artifact,
  DocumentArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ContextService } from 'src/common/context/services/context.service';
import { prepareContentForWrite } from 'src/domain/artifacts/application/util/prepare-content-for-write.util';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { addVersionWithRetry } from 'src/domain/artifacts/application/util/add-version-with-retry.util';
import { FindLetterheadUseCase } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.use-case';
import { FindLetterheadQuery } from 'src/domain/letterheads/application/use-cases/find-letterhead/find-letterhead.query';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ArtifactDatasetBindingService } from 'src/domain/artifacts/application/services/artifact-dataset-binding.service';
import {
  ArtifactImageBindingService,
  type PrepareImageChanges,
} from 'src/domain/artifacts/application/services/artifact-image-binding.service';

@Injectable()
export class UpdateArtifactUseCase {
  private readonly logger = new Logger(UpdateArtifactUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
    private readonly findLetterheadUseCase: FindLetterheadUseCase,
    private readonly datasetBinding: ArtifactDatasetBindingService,
    private readonly imageBinding: ArtifactImageBindingService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(
    command: UpdateArtifactCommand,
  ): Promise<ArtifactVersion | void> {
    this.logger.log({ artifactId: command.artifactId }, 'Updating artifact');

    const { userId, orgId } = getRequiredUserContext(this.contextService);

    if (command.letterheadId) {
      await this.findLetterheadUseCase.execute(
        new FindLetterheadQuery({ letterheadId: command.letterheadId }),
      );
    }

    const artifact = await this.artifactsRepository.findById(
      command.artifactId,
      userId,
    );
    if (!artifact) {
      throw new ArtifactNotFoundError(command.artifactId);
    }

    this.assertExpectedType(command, artifact);
    const isDocument = artifact instanceof DocumentArtifact;
    this.assertLetterheadAllowed(command, artifact, isDocument);

    if (command.content === undefined) {
      return await this.updateLetterheadOnly(command);
    }

    const content = prepareContentForWrite(artifact.type, command.content);
    this.validateContentLength(content);
    const images = await this.imageBinding.stage(artifact, orgId, {
      bindings: command.images,
      removals: command.removeImages,
    });
    return await this.imageBinding.commit(artifact.id, images, (prepare) =>
      this.addContentVersion(command, userId, content, prepare),
    );
  }

  private validateContentLength(content: string): void {
    if (content.length > ARTIFACT_MAX_CONTENT_LENGTH) {
      throw new ArtifactContentTooLargeError(
        content.length,
        ARTIFACT_MAX_CONTENT_LENGTH,
      );
    }
  }

  private assertExpectedType(
    command: UpdateArtifactCommand,
    artifact: Artifact,
  ): void {
    if (command.expectedType && command.expectedType !== artifact.type) {
      throw new ArtifactTypeMismatchError(
        artifact.id,
        command.expectedType,
        artifact.type,
      );
    }
  }

  private assertLetterheadAllowed(
    command: UpdateArtifactCommand,
    artifact: Artifact,
    isDocument: boolean,
  ): void {
    if (command.letterheadId !== undefined && !isDocument) {
      throw new ArtifactLetterheadNotSupportedError(artifact.type);
    }
  }

  private async updateLetterheadOnly(
    command: UpdateArtifactCommand,
  ): Promise<void> {
    if (command.letterheadId !== undefined) {
      await this.artifactsRepository.updateLetterheadId(
        command.artifactId,
        command.letterheadId,
      );
    }
  }

  private async addContentVersion(
    command: UpdateArtifactCommand,
    userId: UUID,
    content: string,
    prepareImages: PrepareImageChanges,
  ): Promise<ArtifactVersion> {
    const authorType = command.authorType ?? AuthorType.USER;

    return addVersionWithRetry({
      repository: this.artifactsRepository,
      logger: this.logger,
      artifactId: command.artifactId,
      buildVersion: async () => {
        const freshArtifact = await this.findAtExpectedVersion(command, userId);
        const datasets = await this.datasetBinding.prepareForNextVersion(
          freshArtifact,
          userId,
          { bindings: command.datasets, removals: command.removeDatasets },
        );

        return {
          expectedCurrentVersionNumber: freshArtifact.currentVersionNumber,
          letterheadId: command.letterheadId,
          datasetChanges: datasets.changes,
          imageChanges: await prepareImages(),
          version: new ArtifactVersion({
            artifactId: freshArtifact.id,
            versionNumber: freshArtifact.currentVersionNumber + 1,
            content,
            authorType,
            authorId: authorType === AuthorType.USER ? userId : null,
            datasetNames: datasets.datasetNames,
          }),
        };
      },
    });
  }

  /** Read again in each attempt, so a version saved in the meantime counts. */
  private async findAtExpectedVersion(
    command: UpdateArtifactCommand,
    userId: UUID,
  ): Promise<Artifact> {
    const artifact = await this.artifactsRepository.findById(
      command.artifactId,
      userId,
    );
    if (!artifact) {
      throw new ArtifactNotFoundError(command.artifactId);
    }
    if (
      command.expectedVersionNumber !== undefined &&
      command.expectedVersionNumber !== artifact.currentVersionNumber
    ) {
      throw new ArtifactExpectedVersionMismatchError(
        command.artifactId,
        command.expectedVersionNumber,
        artifact.currentVersionNumber,
      );
    }
    return artifact;
  }
}
