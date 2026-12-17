import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { ARTIFACT_IMAGE_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const MEGABYTE = 1024 * 1024;

/** A generated image's ID, or `<messageId>:<index>` from an upload's label. */
export const DECK_IMAGE_REF_PATTERN =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(:\\d{1,3})?$';

/** The `images` parameter of create_deck and edit_deck. */
export const deckImagesParameter = {
  type: 'array' as const,
  maxItems: ARTIFACT_IMAGE_LIMITS.maxImages,
  description:
    'Images the slides show by name with SlideImage or ImageTextSlide. Each entry copies one image of this conversation into the deck, so the deck keeps it; binding a name again replaces its image, and images you do not mention stay bound. ' +
    `Only images from this conversation are possible, not images from the web. PNG, JPEG or WebP, at most ${ARTIFACT_IMAGE_LIMITS.maxBytes / MEGABYTE} MB each; a deck holds at most ${ARTIFACT_IMAGE_LIMITS.maxImages} images and ${ARTIFACT_IMAGE_LIMITS.maxTotalBytes / MEGABYTE} MB.`,
  items: {
    type: 'object' as const,
    properties: {
      name: {
        type: 'string' as const,
        description:
          'The name the slides show the image by, e.g. "townHall": a letter, then letters, digits, "_" or "-".',
      },
      image_ref: {
        type: 'string' as const,
        pattern: DECK_IMAGE_REF_PATTERN,
        description:
          "For an image the user uploaded, the ref from its '[image ref: …]' label (e.g. 3f2c…:0), copied exactly; for an image generate_image created, the image ID it returned.",
      },
    },
    required: ['name', 'image_ref'] as const,
    additionalProperties: false,
  },
} as const satisfies JSONSchema;

export type DeckImagesParameter = FromSchema<typeof deckImagesParameter>;

/** The `remove_images` parameter of edit_deck. */
export const deckRemoveImagesParameter = {
  type: 'array' as const,
  items: { type: 'string' as const },
  description:
    'Names of images the slides no longer show, to unbind and delete them.',
} as const satisfies JSONSchema;
