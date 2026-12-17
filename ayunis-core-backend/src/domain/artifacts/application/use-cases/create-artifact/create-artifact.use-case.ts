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
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  @Transactional()
  async execute(command: CreateArtifactCommand): Promise<Artifact> {
    this.logger.log({ type: command.type }, 'Creating artifact');

    const userId = this.resolveUserId();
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
    const createdArtifact = await this.artifactsRepository.create(artifact);

    const version = new ArtifactVersion({
      artifactId: createdArtifact.id,
      versionNumber: 1,
      content,
      authorType: command.authorType,
      authorId: command.authorType === AuthorType.USER ? userId : null,
      datasetNames: datasets.datasetNames,
    });

    await this.artifactsRepository.addVersion(version);
    if (datasets.changes) {
      await this.datasetsRepository.applyChanges(
        createdArtifact.id,
        datasets.changes,
      );
    }

    return this.withVersion(createdArtifact, version);
  }

  private resolveUserId(): UUID {
    const { userId } = getRequiredUserContext(this.contextService);
    return userId;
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
