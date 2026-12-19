import type { ArtifactImage } from 'src/domain/artifacts/domain/artifact-image.entity';

/** Binds an image's bytes to a deck under a name, replacing an image of that name. */
export interface ArtifactImageBinding {
  readonly name: string;
  readonly data: Buffer;
  readonly contentType: string;
}

/** The image writes that go with one new version, in its transaction. */
export interface ArtifactImageChanges {
  readonly upserts: readonly ArtifactImage[];
  readonly removals: readonly string[];
}
