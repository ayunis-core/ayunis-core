import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { ApplicationError } from 'src/common/errors/base.error';
import { UploadOrgObjectUseCase } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.use-case';
import { UploadOrgObjectCommand } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.command';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { DeleteObjectCommand } from 'src/domain/storage/application/use-cases/delete-object/delete-object.command';
import {
  contentTypeToExtension,
  isAllowedImageContentType,
} from 'src/common/util/content-type.util';
import { GeneratedImagesRepository } from 'src/domain/threads/application/ports/generated-images.repository.port';
import { GeneratedImage } from 'src/domain/threads/domain/generated-image.entity';
import {
  GeneratedImageSaveFailedError,
  UnsupportedImageContentTypeError,
} from 'src/domain/threads/application/threads.errors';
import { SaveGeneratedImageCommand } from './save-generated-image.command';

@Injectable()
export class SaveGeneratedImageUseCase {
  private readonly logger = new Logger(SaveGeneratedImageUseCase.name);

  constructor(
    private readonly generatedImagesRepository: GeneratedImagesRepository,
    private readonly uploadOrgObjectUseCase: UploadOrgObjectUseCase,
    private readonly deleteObjectUseCase: DeleteObjectUseCase,
  ) {}

  async execute(command: SaveGeneratedImageCommand): Promise<{ id: UUID }> {
    const logContext = {
      orgId: command.orgId,
      threadId: command.threadId,
    };
    this.logger.log(logContext, 'execute');
    if (!isAllowedImageContentType(command.contentType)) {
      throw new UnsupportedImageContentTypeError(command.contentType);
    }

    try {
      const imageId = randomUUID();
      const ext = contentTypeToExtension(command.contentType);
      const storageKey = `generated-images/${command.orgId}/${command.threadId}/${imageId}${ext}`;

      await this.uploadImage(command, storageKey);

      const image = new GeneratedImage(
        imageId,
        command.orgId,
        command.userId,
        command.threadId,
        command.contentType,
        command.isAnonymous,
        storageKey,
      );

      try {
        await this.generatedImagesRepository.save(image);
      } catch (dbError) {
        await this.cleanupUploadedObject(storageKey);
        throw dbError;
      }

      const savedLogContext = { imageId, fileName: storageKey };
      this.logger.log(savedLogContext, 'Generated image saved');

      return { id: imageId };
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        { ...logContext, err: error as Error },
        'Failed to save generated image',
      );
      throw new GeneratedImageSaveFailedError(
        error instanceof Error ? error : new Error('Unknown error'),
      );
    }
  }

  private async uploadImage(
    command: SaveGeneratedImageCommand,
    storageKey: string,
  ): Promise<void> {
    await this.uploadOrgObjectUseCase.execute(
      new UploadOrgObjectCommand(command.orgId, storageKey, command.imageData, {
        'content-type': command.contentType,
      }),
    );
  }

  private async cleanupUploadedObject(storageKey: string): Promise<void> {
    try {
      await this.deleteObjectUseCase.execute(
        new DeleteObjectCommand(storageKey),
      );
      this.logger.log(
        {
          fileName: storageKey,
        },
        'Cleaned up orphaned blob after DB save failure',
      );
    } catch (cleanupError) {
      this.logger.error(
        {
          fileName: storageKey,
          err: cleanupError as Error,
        },
        'Failed to clean up orphaned blob',
      );
    }
  }
}
