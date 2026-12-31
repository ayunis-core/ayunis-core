import { MessageContentInvalidError } from 'src/domain/messages/domain/messages.errors';
import {
  sniffAllowedImageContentType,
  isAllowedImageContentType,
} from 'src/common/util/content-type.util';

const MIB = 1024 * 1024;

// Uploads are downscaled before storage, so they may exceed the stored-image
// ceiling. These bound the raw request.
export const MAX_UPLOAD_IMAGE_SIZE_BYTES = 20 * MIB;
export const MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES = 80 * MIB;

export interface ImageUpload {
  readonly buffer: Buffer;
  readonly contentType: string;
}

export function assertValidImageUploads(images: readonly ImageUpload[]): void {
  images.forEach(assertValidImageUpload);
  const totalSize = images.reduce((sum, img) => sum + img.buffer.length, 0);
  if (totalSize > MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES) {
    throw new MessageContentInvalidError(
      `Total image size exceeds maximum of ${MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES / MIB} MiB`,
    );
  }
}

function assertValidImageUpload(image: ImageUpload): void {
  if (image.buffer.length > MAX_UPLOAD_IMAGE_SIZE_BYTES) {
    throw new MessageContentInvalidError(
      `Image exceeds maximum size of ${MAX_UPLOAD_IMAGE_SIZE_BYTES / MIB} MiB`,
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
