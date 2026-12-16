import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { ApplyEditsToArtifactCommand } from './apply-edits-to-artifact.command';
import {
  ArtifactEditAmbiguousError,
  ArtifactEditNotFoundError,
  ArtifactExpectedVersionMismatchError,
  ArtifactNotFoundError,
  ArtifactTypeMismatchError,
  ArtifactVersionNotFoundError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { ArtifactContentTooLargeError } from 'src/domain/artifacts/domain/artifact-content.errors';
import { ARTIFACT_MAX_CONTENT_LENGTH } from 'src/domain/artifacts/domain/artifacts.constants';
import { ArtifactVersion } from 'src/domain/artifacts/domain/artifact-version.entity';
import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import { ContextService } from 'src/common/context/services/context.service';
import { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';
import { UpdateArtifactCommand } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.command';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';

@Injectable()
export class ApplyEditsToArtifactUseCase {
  private readonly logger = new Logger(ApplyEditsToArtifactUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
    private readonly updateArtifactUseCase: UpdateArtifactUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(
    command: ApplyEditsToArtifactCommand,
  ): Promise<ArtifactVersion> {
    this.logger.log(
      {
        artifactId: command.artifactId,
        editCount: command.edits.length,
      },
      'Applying edits to artifact',
    );

    const { userId } = getRequiredUserContext(this.contextService);

    // Fetch artifact with versions to get current content
    const artifact = await this.artifactsRepository.findByIdWithVersions(
      command.artifactId,
      userId,
    );
    if (!artifact) {
      throw new ArtifactNotFoundError(command.artifactId);
    }

    this.assertExpectations(command, artifact);

    const currentVersion = artifact.versions.find(
      (v) => v.versionNumber === artifact.currentVersionNumber,
    );
    if (!currentVersion) {
      throw new ArtifactVersionNotFoundError(
        command.artifactId,
        artifact.currentVersionNumber,
      );
    }

    const content = this.applyEdits(currentVersion.content, command.edits);

    // The edits were computed from this version; a version saved in the
    // meantime must fail the write instead of being silently overwritten.
    const updateCommand = new UpdateArtifactCommand({
      artifactId: command.artifactId,
      content: content,
      authorType: command.authorType,
      expectedVersionNumber: artifact.currentVersionNumber,
      expectedType: command.expectedType,
      datasets: command.datasets,
      removeDatasets: command.removeDatasets,
    });

    const result = await this.updateArtifactUseCase.execute(updateCommand);
    // Content is always provided here so result is always an ArtifactVersion
    return result as ArtifactVersion;
  }

  private assertExpectations(
    command: ApplyEditsToArtifactCommand,
    artifact: Artifact,
  ): void {
    if (command.expectedType && command.expectedType !== artifact.type) {
      throw new ArtifactTypeMismatchError(
        artifact.id,
        command.expectedType,
        artifact.type,
      );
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
  }

  private applyEdits(
    originalContent: string,
    edits: ApplyEditsToArtifactCommand['edits'],
  ): string {
    let content = originalContent;

    for (let i = 0; i < edits.length; i++) {
      const { oldText, newText } = edits[i];

      if (oldText.length === 0) {
        throw new ArtifactEditNotFoundError(i + 1, oldText);
      }

      const occurrences = this.findOccurrences(content, oldText);

      if (occurrences.length === 0) {
        throw new ArtifactEditNotFoundError(i + 1, oldText);
      }
      if (occurrences.length > 1) {
        throw new ArtifactEditAmbiguousError(i + 1, oldText);
      }

      const index = occurrences[0];
      content =
        content.substring(0, index) +
        newText +
        content.substring(index + oldText.length);
    }

    if (content.length > ARTIFACT_MAX_CONTENT_LENGTH) {
      throw new ArtifactContentTooLargeError(
        content.length,
        ARTIFACT_MAX_CONTENT_LENGTH,
      );
    }

    return content;
  }

  private findOccurrences(content: string, searchText: string): number[] {
    const indices: number[] = [];
    let index = content.indexOf(searchText);

    while (index !== -1) {
      indices.push(index);
      index = content.indexOf(searchText, index + 1);
    }

    return indices;
  }
}
