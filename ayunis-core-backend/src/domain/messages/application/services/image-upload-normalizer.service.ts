import { Injectable, Logger } from '@nestjs/common';
import {
  ImageNormalizerPort,
  type NormalizableImage,
} from 'src/domain/messages/application/ports/image-normalizer.port';
import { MessageContentInvalidError } from 'src/domain/messages/application/messages.errors';
import { MAX_IMAGE_SIZE_BYTES } from 'src/domain/messages/application/util/image-upload-policy.util';
import type { ImageUpload } from 'src/domain/messages/application/util/validate-image-uploads.util';
import { sniffAllowedImageContentType } from 'src/common/util/content-type.util';

/** Fits validated uploads within the image upload policy before a model sees them. */
@Injectable()
export class ImageUploadNormalizer {
  private readonly logger = new Logger(ImageUploadNormalizer.name);

  constructor(private readonly imageNormalizer: ImageNormalizerPort) {}

  async normalize(
    uploads: readonly ImageUpload[],
  ): Promise<NormalizableImage[]> {
    const images: NormalizableImage[] = [];
    // Sequential, so one request decodes at most one image at a time.
    for (const upload of uploads) {
      images.push(await this.normalizeOne(upload));
    }
    return images;
  }

  private async normalizeOne(upload: ImageUpload): Promise<NormalizableImage> {
    const contentType = sniffAllowedImageContentType(upload.buffer);
    if (!contentType) {
      throw new MessageContentInvalidError('Unsupported image format');
    }
    const normalized = await this.imageNormalizer.normalize({
      buffer: upload.buffer,
      contentType,
    });
    if (normalized.buffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new MessageContentInvalidError(
        'Image is still too large after downscaling',
      );
    }
    this.logger.debug(
      {
        uploadedBytes: upload.buffer.length,
        storedBytes: normalized.buffer.length,
        contentType: normalized.contentType,
      },
      'Normalized uploaded image',
    );
    return normalized;
  }
}
