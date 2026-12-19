import { randomUUID, type UUID } from 'crypto';
import { ArtifactImageBindingService } from './artifact-image-binding.service';
import type { ArtifactImagesRepository } from 'src/domain/artifacts/application/ports/artifact-images-repository.port';
import {
  ArtifactImageNotBoundError,
  ArtifactImagesNotSupportedError,
} from 'src/domain/artifacts/application/artifacts.errors';
import {
  DeckArtifact,
  JsxArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { ArtifactImage } from 'src/domain/artifacts/domain/artifact-image.entity';
import {
  ArtifactImagesLimitExceededError,
  ArtifactImageTooLargeError,
} from 'src/domain/artifacts/domain/artifact-image.errors';
import { ARTIFACT_IMAGE_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import type { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import type { UploadOrgObjectUseCase } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.use-case';

const orgId = randomUUID();
const threadId = randomUUID();

function setup(stored: ArtifactImage[] = []) {
  const repository = {
    findByArtifactId: jest.fn().mockResolvedValue(stored),
  };
  const upload = { execute: jest.fn().mockResolvedValue(undefined) };
  const remove = { execute: jest.fn().mockResolvedValue(undefined) };
  const service = new ArtifactImageBindingService(
    repository as unknown as ArtifactImagesRepository,
    upload as unknown as UploadOrgObjectUseCase,
    remove as unknown as DeleteObjectUseCase,
  );
  const uploadedKeys = () =>
    upload.execute.mock.calls.map(
      ([command]: [{ objectName: string }]) => command.objectName,
    );
  const deletedKeys = () =>
    remove.execute.mock.calls.map(
      ([command]: [{ objectName: string }]) => command.objectName,
    );
  return { service, upload, uploadedKeys, deletedKeys };
}

const deck = () =>
  new DeckArtifact({ threadId, userId: randomUUID(), title: 'Haushalt 2027' });

const photo = (name: string, bytes = 1024) => ({
  name,
  data: Buffer.alloc(bytes),
  contentType: 'image/jpeg',
});

function storedImage(artifactId: UUID, name: string): ArtifactImage {
  return ArtifactImage.create({
    orgId,
    threadId,
    artifactId,
    name,
    contentType: 'image/png',
    sizeBytes: 2048,
  });
}

describe('ArtifactImageBindingService', () => {
  it('deletes the copies it uploaded when the version write fails', async () => {
    const { service, uploadedKeys, deletedKeys } = setup();
    const artifact = deck();
    const staged = await service.stage(artifact, orgId, {
      bindings: [photo('rathaus'), photo('schule')],
    });

    await expect(
      service.commit(artifact.id, staged, async (prepare) => {
        await prepare();
        throw new Error('version conflict');
      }),
    ).rejects.toThrow('version conflict');

    expect(uploadedKeys()).toHaveLength(2);
    expect(deletedKeys()).toEqual(uploadedKeys());
  });

  it('deletes the stored copies of replaced and removed images once the write is saved, and keeps the others', async () => {
    const artifact = deck();
    const kept = storedImage(artifact.id, 'logo');
    const replaced = storedImage(artifact.id, 'rathaus');
    const removed = storedImage(artifact.id, 'altbau');
    const { service, uploadedKeys, deletedKeys } = setup([
      kept,
      replaced,
      removed,
    ]);
    const staged = await service.stage(artifact, orgId, {
      bindings: [photo('rathaus')],
      removals: ['altbau'],
    });

    const changes = await service.commit(artifact.id, staged, (prepare) =>
      prepare(),
    );

    expect(changes?.upserts.map((image) => image.name)).toEqual(['rathaus']);
    expect(changes?.removals).toEqual(['altbau']);
    expect(deletedKeys()).toEqual([replaced.storageKey, removed.storageKey]);
    expect(uploadedKeys()).not.toContain(replaced.storageKey);
  });

  it('refuses images beyond the per-deck count before uploading any', async () => {
    const { service, upload } = setup();
    const bindings = Array.from(
      { length: ARTIFACT_IMAGE_LIMITS.maxImages + 1 },
      (_, i) => photo(`bild${i}`),
    );

    await expect(service.stage(deck(), orgId, { bindings })).rejects.toThrow(
      ArtifactImagesLimitExceededError,
    );
    expect(upload.execute).not.toHaveBeenCalled();
  });

  it('refuses a write that would take the deck past its total size, counting the images it keeps', async () => {
    const artifact = deck();
    const nearlyFull = Array.from({ length: 5 }, (_, i) =>
      Object.assign(storedImage(artifact.id, `bild${i}`), {
        sizeBytes: ARTIFACT_IMAGE_LIMITS.maxBytes,
      }),
    );
    const { service, deletedKeys, uploadedKeys } = setup(nearlyFull);
    const staged = await service.stage(artifact, orgId, {
      bindings: [photo('neu', 1024 * 1024)],
    });

    await expect(
      service.commit(artifact.id, staged, (prepare) => prepare()),
    ).rejects.toThrow(ArtifactImagesLimitExceededError);
    expect(deletedKeys()).toEqual(uploadedKeys());
  });

  it('refuses a single image above the per-image limit', async () => {
    const { service, upload } = setup();

    await expect(
      service.stage(deck(), orgId, {
        bindings: [photo('plakat', ARTIFACT_IMAGE_LIMITS.maxBytes + 1)],
      }),
    ).rejects.toThrow(ArtifactImageTooLargeError);
    expect(upload.execute).not.toHaveBeenCalled();
  });

  it('refuses to remove an image the deck does not have, naming the ones it has', async () => {
    const artifact = deck();
    const { service } = setup([storedImage(artifact.id, 'logo')]);
    const staged = await service.stage(artifact, orgId, {
      removals: ['rathaus'],
    });

    await expect(
      service.commit(artifact.id, staged, (prepare) => prepare()),
    ).rejects.toThrow(
      new ArtifactImageNotBoundError(artifact.id, 'rathaus', ['logo']),
    );
  });

  it('refuses images for an artifact that is not a deck', async () => {
    const { service } = setup();
    const dashboard = new JsxArtifact({
      threadId,
      userId: randomUUID(),
      title: 'Wartezeiten',
    });

    await expect(
      service.stage(dashboard, orgId, { bindings: [photo('logo')] }),
    ).rejects.toThrow(ArtifactImagesNotSupportedError);
  });
});
