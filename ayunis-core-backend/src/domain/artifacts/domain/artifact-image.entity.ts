import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { contentTypeToExtension } from 'src/common/util/content-type.util';
import {
  ARTIFACT_IMAGE_CONTENT_TYPES,
  ARTIFACT_IMAGE_LIMITS,
  ARTIFACT_IMAGE_NAME_PATTERN,
} from 'src/domain/artifacts/domain/artifacts.constants';
import {
  ArtifactImageTooLargeError,
  InvalidArtifactImageError,
} from 'src/domain/artifacts/domain/artifact-image.errors';

/**
 * An image a deck shows by name: a copy of a chat image's bytes in object
 * storage, so it no longer depends on the message or generated image it came
 * from. Images belong to the artifact, not to a version; binding a name again
 * replaces the image for every version.
 */
export class ArtifactImage {
  public readonly id: UUID;
  public readonly artifactId: UUID;
  public readonly name: string;
  public readonly contentType: string;
  public readonly sizeBytes: number;
  public readonly storageKey: string;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    artifactId: UUID;
    name: string;
    contentType: string;
    sizeBytes: number;
    storageKey: string;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.artifactId = params.artifactId;
    this.name = params.name;
    this.contentType = params.contentType;
    this.sizeBytes = params.sizeBytes;
    this.storageKey = params.storageKey;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  /**
   * A new image for the artifact, stored under its chat's storage prefix:
   * artifacts are deleted with their chat, and every way a chat is deleted
   * (by its creator, retention, user or workspace deletion) purges
   * `<orgId>/<threadId>/`. The extra path segments keep the key out of the
   * orphaned message-image cleanup, which only reads
   * `<orgId>/<threadId>/<messageId>/<file>`.
   */
  static create(params: {
    orgId: UUID;
    threadId: UUID;
    artifactId: UUID;
    name: string;
    contentType: string;
    sizeBytes: number;
  }): ArtifactImage {
    assertValidImageName(params.name);
    const contentType = params.contentType.toLowerCase();
    if (!ARTIFACT_IMAGE_CONTENT_TYPES.has(contentType)) {
      throw new InvalidArtifactImageError(
        params.name,
        `${params.contentType} images are not supported; use PNG, JPEG or WebP`,
      );
    }
    if (params.sizeBytes > ARTIFACT_IMAGE_LIMITS.maxBytes) {
      throw new ArtifactImageTooLargeError(params.name);
    }
    const id = randomUUID();
    return new ArtifactImage({
      id,
      artifactId: params.artifactId,
      name: params.name,
      contentType,
      sizeBytes: params.sizeBytes,
      storageKey: `${params.orgId}/${params.threadId}/artifacts/${params.artifactId}/images/${id}${contentTypeToExtension(contentType)}`,
    });
  }
}

export function assertValidImageName(name: string): void {
  if (!ARTIFACT_IMAGE_NAME_PATTERN.test(name)) {
    throw new InvalidArtifactImageError(
      name,
      'names start with a letter and contain only letters, digits, "_" and "-" (at most 64 characters)',
    );
  }
}
