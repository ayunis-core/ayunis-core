import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { CreateArtifactCommand } from './create-artifact.command';
import {
  Artifact,
  DiagramArtifact,
  DocumentArtifact,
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
import { UserContentMaskingService } from 'src/domain/artifacts/application/services/user-content-masking.service';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

@Injectable()
export class CreateArtifactUseCase {
  private readonly logger = new Logger(CreateArtifactUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly contextService: ContextService,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly findLetterheadUseCase: FindLetterheadUseCase,
    private readonly userContentMaskingService: UserContentMaskingService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(command: CreateArtifactCommand): Promise<Artifact> {
    this.logger.log({ type: command.type }, 'Creating artifact');

    const { userId, orgId } = getRequiredUserContext(this.contextService);
    const preparedContent = prepareContentForWrite(
      command.type,
      command.content,
    );
    this.validateContentLength(preparedContent);

    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(command.threadId),
    );

    if (command.type === ArtifactType.DOCUMENT && command.letterheadId) {
      await this.findLetterheadUseCase.execute(
        new FindLetterheadQuery({ letterheadId: command.letterheadId }),
      );
    }

    const content = await this.maskUserContent(
      command,
      thread,
      orgId,
      preparedContent,
    );
    return await this.persistArtifact(command, userId, content);
  }

  // Masking calls the anonymize service, so it runs before the transaction
  // instead of holding a connection open while it waits.
  @Transactional()
  private async persistArtifact(
    command: CreateArtifactCommand,
    userId: UUID,
    content: string,
  ): Promise<Artifact> {
    const createdArtifact = await this.artifactsRepository.create(
      this.buildArtifact(command, userId),
    );

    const version = new ArtifactVersion({
      artifactId: createdArtifact.id,
      versionNumber: 1,
      content,
      authorType: command.authorType,
      authorId: command.authorType === AuthorType.USER ? userId : null,
    });

    await this.artifactsRepository.addVersion(version);

    return this.withVersion(createdArtifact, version);
  }

  private async maskUserContent(
    command: CreateArtifactCommand,
    thread: Thread,
    orgId: UUID,
    content: string,
  ): Promise<string> {
    if (command.authorType !== AuthorType.USER) {
      return content;
    }
    const masked = await this.userContentMaskingService.mask({
      thread,
      orgId,
      type: command.type,
      content,
    });
    this.validateContentLength(masked);
    return masked;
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
    return new DiagramArtifact(base);
  }
}
