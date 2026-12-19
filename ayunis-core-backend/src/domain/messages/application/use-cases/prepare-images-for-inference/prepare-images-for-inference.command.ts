import type { ImageUpload } from 'src/domain/messages/application/util/validate-image-uploads.util';
import { validateImageUploads } from 'src/domain/messages/application/util/validate-image-uploads.util';

export class PrepareImagesForInferenceCommand {
  constructor(public readonly uploads: readonly ImageUpload[]) {
    validateImageUploads(uploads);
  }
}
