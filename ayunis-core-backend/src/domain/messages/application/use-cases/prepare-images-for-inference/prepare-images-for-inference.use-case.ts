import type { ImageContent } from '@ayunis/inference';
import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMessageError } from 'src/domain/messages/application/messages.errors';
import { ImageUploadNormalizer } from 'src/domain/messages/application/services/image-upload-normalizer.service';
import { PrepareImagesForInferenceCommand } from './prepare-images-for-inference.command';

/**
 * Normalizes uploaded images like stored chat images, for a model request
 * that uses them without storing them.
 */
@Injectable()
export class PrepareImagesForInferenceUseCase {
  private readonly logger = new Logger(PrepareImagesForInferenceUseCase.name);

  constructor(private readonly imageUploadNormalizer: ImageUploadNormalizer) {}

  @HandleUnexpectedErrors(UnexpectedMessageError)
  async execute(
    command: PrepareImagesForInferenceCommand,
  ): Promise<ImageContent[]> {
    this.logger.log(
      { imageCount: command.uploads.length },
      'Preparing images for inference',
    );
    const images = await this.imageUploadNormalizer.normalize(command.uploads);
    return images.map((image) => ({
      type: 'image',
      data: image.buffer.toString('base64'),
      mediaType: image.contentType,
    }));
  }
}
