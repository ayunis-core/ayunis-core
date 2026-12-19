import { randomUUID } from 'crypto';
import { ArtifactImage } from './artifact-image.entity';
import { InvalidArtifactImageError } from './artifact-image.errors';

describe('ArtifactImage', () => {
  const orgId = randomUUID();
  const threadId = randomUUID();
  const artifactId = randomUUID();
  const create = (contentType: string) =>
    ArtifactImage.create({
      orgId,
      threadId,
      artifactId,
      name: 'rathaus',
      contentType,
      sizeBytes: 1024,
    });

  it('stores the copy under its chat storage prefix, which every chat deletion purges, but outside the message-image layout the orphan cleanup deletes from', () => {
    const image = create('image/jpeg');

    expect(image.storageKey.startsWith(`${orgId}/${threadId}/`)).toBe(true);
    expect(image.storageKey.split('/')).toHaveLength(6);
    expect(image.storageKey.endsWith(`${image.id}.jpg`)).toBe(true);
  });

  it.each(['image/svg+xml', 'text/html'])(
    'refuses %s, which can carry script',
    (contentType) => {
      expect(() => create(contentType)).toThrow(InvalidArtifactImageError);
    },
  );
});
