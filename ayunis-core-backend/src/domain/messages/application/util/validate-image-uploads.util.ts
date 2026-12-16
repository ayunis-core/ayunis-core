import { MessageContentInvalidError } from 'src/domain/messages/application/messages.errors';
import {
  MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES,
  MAX_UPLOAD_IMAGE_SIZE_BYTES,
} from 'src/domain/messages/application/util/image-upload-policy.util';
import {
  sniffAllowedImageContentType,
  isAllowedImageContentType,
} from 'src/common/util/content-type.util';

export interface ImageUpload {
  readonly buffer: Buffer;
  readonly contentType: string;
}

export function validateImageUploads(images: readonly ImageUpload[]): void {
  images.forEach(validateImageUpload);
  const totalSize = images.reduce((sum, img) => sum + img.buffer.length, 0);
  if (totalSize > MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES) {
    throw new MessageContentInvalidError(
      `Total image size exceeds maximum of ${MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES / (1024 * 1024)} MiB`,
    );
  }
}

function validateImageUpload(image: ImageUpload): void {
  if (image.buffer.length > MAX_UPLOAD_IMAGE_SIZE_BYTES) {
    throw new MessageContentInvalidError(
      `Image exceeds maximum size of ${MAX_UPLOAD_IMAGE_SIZE_BYTES / (1024 * 1024)} MiB`,
    );
  }
  if (!isAllowedImageContentType(image.contentType)) {
    throw new MessageContentInvalidError(
      `Unsupported image content type: ${image.contentType}`,
    );
  }
  if (
    sniffAllowedImageContentType(image.buffer) !==
    image.contentType.toLowerCase()
  ) {
    throw new MessageContentInvalidError(
      `Image bytes do not match the declared content type ${image.contentType}`,
    );
  }
}
