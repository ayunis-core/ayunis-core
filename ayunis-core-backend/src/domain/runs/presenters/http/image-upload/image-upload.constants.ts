import { ALLOWED_IMAGE_CONTENT_TYPES } from 'src/common/util/content-type.util';
import {
  MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES,
  MAX_UPLOAD_IMAGE_SIZE_BYTES,
} from 'src/domain/messages/domain/image-upload';

export const MAX_IMAGES = 10;
export const MAX_IMAGE_SIZE_BYTES = MAX_UPLOAD_IMAGE_SIZE_BYTES;
export const MAX_TOTAL_SIZE_BYTES = MAX_TOTAL_UPLOAD_IMAGE_SIZE_BYTES;
// Raw upload bytes held in memory across all in-flight image messages. Sized
// against the app container's 10 GiB limit next to a 6 GiB heap ceiling and
// at most two decoded frames.
export const IMAGE_UPLOAD_BYTE_BUDGET = 1536 * 1024 * 1024;
export const IMAGE_UPLOAD_RETRY_AFTER_SECONDS = 5;
export const ALLOWED_IMAGE_TYPES: readonly string[] =
  ALLOWED_IMAGE_CONTENT_TYPES;
