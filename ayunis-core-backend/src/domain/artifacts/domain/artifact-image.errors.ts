import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import { ARTIFACT_IMAGE_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

export enum ArtifactImageErrorCode {
  ARTIFACT_IMAGE_INVALID = 'ARTIFACT_IMAGE_INVALID',
  ARTIFACT_IMAGE_TOO_LARGE = 'ARTIFACT_IMAGE_TOO_LARGE',
  ARTIFACT_IMAGES_LIMIT_EXCEEDED = 'ARTIFACT_IMAGES_LIMIT_EXCEEDED',
}

const formatMegabytes = (bytes: number): string =>
  `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export class InvalidArtifactImageError extends ApplicationError {
  constructor(name: string, reason: string, metadata?: ErrorMetadata) {
    super(
      `Image "${name}": ${reason}`,
      ArtifactImageErrorCode.ARTIFACT_IMAGE_INVALID,
      400,
      { imageName: name, ...metadata },
    );
  }
}

export class ArtifactImageTooLargeError extends ApplicationError {
  constructor(name: string) {
    super(
      `Image "${name}" is larger than ${formatMegabytes(ARTIFACT_IMAGE_LIMITS.maxBytes)}, the limit for one image. ` +
        'Ask the user for a smaller version of the image, or leave it out.',
      ArtifactImageErrorCode.ARTIFACT_IMAGE_TOO_LARGE,
      400,
      { imageName: name },
    );
  }
}

export class ArtifactImagesLimitExceededError extends ApplicationError {
  constructor(params: { imageCount: number; totalBytes: number }) {
    const { imageCount, totalBytes } = params;
    const limits = ARTIFACT_IMAGE_LIMITS;
    super(
      `The deck would hold ${imageCount} images with ${formatMegabytes(totalBytes)}, but a deck is limited to ${limits.maxImages} images and ${formatMegabytes(limits.maxTotalBytes)}. ` +
        'Remove images the slides no longer show (remove_images), or bind fewer or smaller images.',
      ArtifactImageErrorCode.ARTIFACT_IMAGES_LIMIT_EXCEEDED,
      400,
      { imageCount, totalBytes },
    );
  }
}
