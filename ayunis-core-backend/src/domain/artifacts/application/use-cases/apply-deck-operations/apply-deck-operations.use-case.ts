import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import {
  ArtifactExpectedVersionMismatchError,
  ArtifactNotFoundError,
  ArtifactTypeMismatchError,
  ArtifactVersionNotFoundError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';
import { UpdateArtifactCommand } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.command';
import type { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ApplyDeckOperationsCommand } from './apply-deck-operations.command';
import type { ApplyDeckOperationsResult } from './apply-deck-operations.result';

/**
 * Adds, replaces, edits, deletes and moves slides of a deck's current
 * version and saves the result as one new version.
 */
@Injectable()
export class ApplyDeckOperationsUseCase {
  private readonly logger = new Logger(ApplyDeckOperationsUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
    private readonly updateArtifactUseCase: UpdateArtifactUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(
    command: ApplyDeckOperationsCommand,
  ): Promise<ApplyDeckOperationsResult> {
    this.logger.log(
      {
        artifactId: command.artifactId,
        operationCount: command.operations.length,
      },
      'Applying deck operations',
    );
    const { userId } = getRequiredUserContext(this.contextService);
    const current = await this.findCurrentVersion(command, userId);

    const { content, changes } = DeckContent.parse(current.content).apply(
      command.operations,
    );

    // The operations were applied to this version; a version saved in the
    // meantime must fail the write instead of being silently overwritten.
    const version = (await this.updateArtifactUseCase.execute(
      new UpdateArtifactCommand({
        artifactId: command.artifactId,
        content: content.serialize(),
        authorType: command.authorType,
        expectedVersionNumber: current.versionNumber,
        expectedType: ArtifactType.DECK,
        datasets: command.datasets,
        removeDatasets: command.removeDatasets,
        images: command.images,
        removeImages: command.removeImages,
      }),
    )) as ArtifactVersion;

    return { version, slideIds: content.slideIds, changes };
  }

  private async findCurrentVersion(
    command: ApplyDeckOperationsCommand,
    userId: UUID,
  ): Promise<ArtifactVersion> {
    const artifact = (
      await this.artifactsRepository.findWithCurrentVersionByIds(
        [command.artifactId],
        userId,
      )
    ).at(0);
    if (!artifact) {
      throw new ArtifactNotFoundError(command.artifactId);
    }
    if (artifact.type !== ArtifactType.DECK) {
      throw new ArtifactTypeMismatchError(
        artifact.id,
        ArtifactType.DECK,
        artifact.type,
      );
    }
    if (command.expectedVersionNumber !== artifact.currentVersionNumber) {
      throw new ArtifactExpectedVersionMismatchError(
        artifact.id,
        command.expectedVersionNumber,
        artifact.currentVersionNumber,
      );
    }
    const current = artifact.versions.find(
      (version) => version.versionNumber === artifact.currentVersionNumber,
    );
    if (!current) {
      throw new ArtifactVersionNotFoundError(
        artifact.id,
        artifact.currentVersionNumber,
      );
    }
    return current;
  }
}
