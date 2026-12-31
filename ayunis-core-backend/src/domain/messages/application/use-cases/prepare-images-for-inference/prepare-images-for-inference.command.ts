import type { ImageUpload } from 'src/domain/messages/domain/image-upload';
import { assertValidImageUploads } from 'src/domain/messages/domain/image-upload';

export class PrepareImagesForInferenceCommand {
  constructor(public readonly uploads: readonly ImageUpload[]) {
    assertValidImageUploads(uploads);
  }
}
