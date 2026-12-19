import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import type {
  ArtifactImageBinding,
  ArtifactImageChanges,
} from 'src/domain/artifacts/application/models/artifact-image-binding.model';
import {
  ArtifactImageNotBoundError,
  ArtifactImagesNotSupportedError,
} from 'src/domain/artifacts/application/artifacts.errors';
import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import {
  ArtifactImage,
  assertValidImageName,
} from 'src/domain/artifacts/domain/artifact-image.entity';
import {
  ArtifactImagesLimitExceededError,
  InvalidArtifactImageError,
} from 'src/domain/artifacts/domain/artifact-image.errors';
import {
  ARTIFACT_IMAGE_LIMITS,
  IMAGE_ARTIFACT_TYPES,
} from 'src/domain/artifacts/domain/artifacts.constants';
import { ObjectNotFoundError } from 'src/domain/storage/application/storage.errors';
import { DeleteObjectCommand } from 'src/domain/storage/application/use-cases/delete-object/delete-object.command';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { UploadOrgObjectCommand } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.command';
import { UploadOrgObjectUseCase } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.use-case';

export interface ImageRequest {
  readonly bindings?: readonly ArtifactImageBinding[];
  readonly removals?: readonly string[];
}

/** The images of a write, uploaded but not yet saved with its version. */
export interface StagedImages {
  readonly upserts: readonly ArtifactImage[];
  readonly removals: readonly string[];
}

/**
 * Prepares the image changes of one attempt to save the version, against
 * the images the artifact holds at that moment.
 */
export type PrepareImageChanges = () => Promise<
  ArtifactImageChanges | undefined
>;

const NO_IMAGES: StagedImages = { upserts: [], removals: [] };

/**
 * Turns the image bindings of a deck write into stored copies and the image
 * rows that go with the new version. The bytes are uploaded before the
 * version is written, since an upload can't join its transaction; a write
 * that fails deletes them again, and a saved one deletes the copies it
 * replaced or removed.
 */
@Injectable()
export class ArtifactImageBindingService {
  private readonly logger = new Logger(ArtifactImageBindingService.name);

  constructor(
    private readonly imagesRepository: ArtifactImagesRepository,
    private readonly uploadOrgObjectUseCase: UploadOrgObjectUseCase,
    private readonly deleteObjectUseCase: DeleteObjectUseCase,
  ) {}

  async stage(
    artifact: Artifact,
    orgId: UUID,
    request: ImageRequest,
  ): Promise<StagedImages> {
    const bindings = request.bindings ?? [];
    const removals = request.removals ?? [];
    if (bindings.length === 0 && removals.length === 0) return NO_IMAGES;
    if (!IMAGE_ARTIFACT_TYPES.has(artifact.type)) {
      throw new ArtifactImagesNotSupportedError(artifact.type);
    }
    assertDistinctNames(bindings, removals);
    removals.forEach(assertValidImageName);
    const upserts = bindings.map((binding) =>
      ArtifactImage.create({
        orgId,
        threadId: artifact.threadId,
        artifactId: artifact.id,
        name: binding.name,
        contentType: binding.contentType,
        sizeBytes: binding.data.length,
      }),
    );
    // Fails a call that can't fit before anything is uploaded.
    assertWithinArtifactLimits([], upserts, removals);
    await this.upload(orgId, upserts, bindings);
    return { upserts, removals };
  }

  /**
   * Runs the write that saves the staged images. `write` calls `prepare` in
   * each attempt; the images the saved attempt replaced or removed are
   * deleted from storage afterwards.
   */
  async commit<T>(
    artifactId: UUID,
    staged: StagedImages,
    write: (prepare: PrepareImageChanges) => Promise<T>,
  ): Promise<T> {
    if (staged.upserts.length === 0 && staged.removals.length === 0) {
      return write(() => Promise.resolve(undefined));
    }
    let released: string[] = [];
    const prepare: PrepareImageChanges = async () => {
      const stored = await this.imagesRepository.findByArtifactId(artifactId);
      assertRemovalsBound(artifactId, staged.removals, stored);
      assertWithinArtifactLimits(stored, staged.upserts, staged.removals);
      const replaced = new Set([
        ...staged.removals,
        ...staged.upserts.map((image) => image.name),
      ]);
      released = stored
        .filter((image) => replaced.has(image.name))
        .map((image) => image.storageKey);
      return { upserts: staged.upserts, removals: staged.removals };
    };
    let result: T;
    try {
      result = await write(prepare);
    } catch (error) {
      await this.deleteObjects(staged.upserts.map((i) => i.storageKey));
      throw error;
    }
    await this.deleteObjects(released);
    return result;
  }

  private async upload(
    orgId: UUID,
    images: readonly ArtifactImage[],
    bindings: readonly ArtifactImageBinding[],
  ): Promise<void> {
    const uploaded: string[] = [];
    try {
      for (const [index, image] of images.entries()) {
        await this.uploadOrgObjectUseCase.execute(
          new UploadOrgObjectCommand(
            orgId,
            image.storageKey,
            bindings[index].data,
            { 'content-type': image.contentType },
          ),
        );
        uploaded.push(image.storageKey);
      }
    } catch (error) {
      await this.deleteObjects(uploaded);
      throw error;
    }
  }

  /**
   * Best effort: a copy that can't be deleted stays until its chat is
   * deleted, which purges the chat's storage prefix.
   */
  private async deleteObjects(keys: readonly string[]): Promise<void> {
    for (const key of keys) {
      try {
        await this.deleteObjectUseCase.execute(new DeleteObjectCommand(key));
      } catch (error) {
        if (error instanceof ObjectNotFoundError) continue;
        this.logger.error(
          { fileName: key, err: error as Error },
          'Failed to delete an artifact image from storage',
        );
      }
    }
  }
}

function assertDistinctNames(
  bindings: readonly ArtifactImageBinding[],
  removals: readonly string[],
): void {
  const seen = new Set<string>();
  for (const name of [...bindings.map((b) => b.name), ...removals]) {
    if (seen.has(name)) {
      throw new InvalidArtifactImageError(
        name,
        'the name appears more than once; bind or remove each image once per call',
      );
    }
    seen.add(name);
  }
}

function assertRemovalsBound(
  artifactId: UUID,
  removals: readonly string[],
  stored: readonly ArtifactImage[],
): void {
  const storedNames = stored.map((image) => image.name);
  const missing = removals.find((name) => !storedNames.includes(name));
  if (missing !== undefined) {
    throw new ArtifactImageNotBoundError(artifactId, missing, storedNames);
  }
}

function assertWithinArtifactLimits(
  stored: readonly ArtifactImage[],
  upserts: readonly ArtifactImage[],
  removals: readonly string[],
): void {
  const replaced = new Set([...removals, ...upserts.map((i) => i.name)]);
  const kept = stored.filter((image) => !replaced.has(image.name));
  const imageCount = kept.length + upserts.length;
  const totalBytes = [...kept, ...upserts].reduce(
    (sum, image) => sum + image.sizeBytes,
    0,
  );
  if (
    imageCount > ARTIFACT_IMAGE_LIMITS.maxImages ||
    totalBytes > ARTIFACT_IMAGE_LIMITS.maxTotalBytes
  ) {
    throw new ArtifactImagesLimitExceededError({ imageCount, totalBytes });
  }
}
