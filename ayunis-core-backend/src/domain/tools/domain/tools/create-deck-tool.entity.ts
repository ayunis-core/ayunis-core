import { DECK_ALLOWED_MODULES } from '@ayunis/artifact-sandbox/reference';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { deckDatasetsParameter } from 'src/domain/tools/domain/tools/jsx-dataset-params';
import { deckImagesParameter } from 'src/domain/tools/domain/tools/deck-image-params';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const createDeckToolParameters = {
  type: 'object' as const,
  properties: {
    title: {
      type: 'string' as const,
      description: 'The title of the presentation',
    },
    slides: {
      type: 'array' as const,
      minItems: 1,
      maxItems: DECK_LIMITS.maxSlides,
      description: `The slides in order. Each entry is the full source of one React module, following the deck reference: \`export default\` the component that draws the slide on its 1280 × 720 px stage. Import only from ${DECK_ALLOWED_MODULES.join(', ')}. No network calls. Do not wrap the source in code fences. At most ${DECK_LIMITS.maxSlideCodeLength} characters per slide.`,
      items: { type: 'string' as const },
    },
    datasets: deckDatasetsParameter,
    images: deckImagesParameter,
  },
  required: ['title', 'slides'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CreateDeckToolParameters = FromSchema<typeof createDeckToolParameters>;

export class CreateDeckTool extends Tool {
  constructor() {
    super({
      name: ToolType.CREATE_DECK,
      description:
        'Create a presentation (slide deck) that the user flips through next to the chat and can present: one React module per slide, built from @ayunis/slides in the Ayunis design as described in the deck reference. The result names the deck and the ID of every slide, which edit_deck and read_deck take. Bind the data a chart shows with datasets instead of pasting it into the code, and the uploaded or generated images the slides show with images. Do not use this for letters or reports (use create_document) or for dashboards and interactive views (use create_jsx).',
      parameters: createDeckToolParameters,
      type: ToolType.CREATE_DECK,
    });
  }

  validateParams(params: Record<string, unknown>): CreateDeckToolParameters {
    return validateToolParams<CreateDeckToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
