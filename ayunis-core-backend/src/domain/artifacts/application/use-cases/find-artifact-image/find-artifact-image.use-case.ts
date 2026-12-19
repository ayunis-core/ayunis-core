import { Injectable, Logger } from '@nestjs/common';
import { ArtifactsRepository } from 'src/domain/artifacts/application/ports/artifacts-repository.port';
import { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import {
  ArtifactImageNotFoundError,
  ArtifactNotFoundError,
  UnexpectedArtifactError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { IMAGE_ARTIFACT_TYPES } from 'src/domain/artifacts/domain/artifacts.constants';
import { ObjectNotFoundError } from 'src/domain/storage/application/storage.errors';
import { DownloadObjectCommand } from 'src/domain/storage/application/use-cases/download-object/download-object.command';
import { DownloadObjectUseCase } from 'src/domain/storage/application/use-cases/download-object/download-object.use-case';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { contentTypeToExtension } from 'src/common/util/content-type.util';
import { FindArtifactImageQuery } from './find-artifact-image.query';

export interface ArtifactImageDownload {
  readonly stream: NodeJS.ReadableStream;
  readonly contentType: string;
  readonly filename: string;
}

/**
 * The image a deck shows under a name. Access to the deck is checked first,
 * with the same rule as its data; any artifact that holds no image of that
 * name answers like a missing one.
 */
@Injectable()
export class FindArtifactImageUseCase {
  private readonly logger = new Logger(FindArtifactImageUseCase.name);

  constructor(
    private readonly artifactsRepository: ArtifactsRepository,
    private readonly imagesRepository: ArtifactImagesRepository,
    private readonly downloadObjectUseCase: DownloadObjectUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedArtifactError)
  async execute(query: FindArtifactImageQuery): Promise<ArtifactImageDownload> {
    this.logger.log(
      { artifactId: query.artifactId, imageName: query.name },
      'Finding artifact image',
    );
    const { userId } = getRequiredUserContext(this.contextService);

    const artifact = await this.artifactsRepository.findById(
      query.artifactId,
      userId,
    );
    if (!artifact) {
      throw new ArtifactNotFoundError(query.artifactId);
    }
    const image = IMAGE_ARTIFACT_TYPES.has(artifact.type)
      ? await this.imagesRepository.findByName(artifact.id, query.name)
      : null;
    if (!image) {
      throw new ArtifactImageNotFoundError(artifact.id, query.name);
    }

    return {
      stream: await this.download(image.storageKey, artifact.id, query.name),
      contentType: image.contentType,
      filename: `${image.name}${contentTypeToExtension(image.contentType)}`,
    };
  }

  // The storage error would name the object's key.
  private async download(
    storageKey: string,
    artifactId: string,
    name: string,
  ): Promise<NodeJS.ReadableStream> {
    try {
      return await this.downloadObjectUseCase.execute(
        new DownloadObjectCommand(storageKey),
      );
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        throw new ArtifactImageNotFoundError(artifactId, name);
      }
      throw error;
    }
  }
}
