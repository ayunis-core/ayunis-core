import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const readDeckToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the deck to read',
    },
    slide_ids: {
      type: 'array' as const,
      maxItems: DECK_LIMITS.maxSlides,
      items: { type: 'string' as const },
      description:
        'The slides whose full code you need. Without it, only the outline is returned.',
    },
  },
  required: ['artifact_id'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type ReadDeckToolParameters = FromSchema<typeof readDeckToolParameters>;

export class ReadDeckTool extends Tool {
  constructor() {
    super({
      name: ToolType.READ_DECK,
      description:
        "Read a deck: its current version and an outline of all slides (ID, position and first heading), plus the full code of the slides you name in slide_ids. Use it before editing slides whose current code isn't in the conversation.",
      descriptionLong:
        'Use read_deck to get the current version of a deck and the exact code of its slides, for example when earlier messages were summarized or after a version conflict. ' +
        'Pass the version as expected_version to edit_deck. ' +
        'Ask only for the slides you need: code that does not fit into one result is left out and listed under omittedSlideIds, to read with another call. ' +
        'read_deck only reads decks.',
      parameters: readDeckToolParameters,
      type: ToolType.READ_DECK,
    });
  }

  validateParams(params: Record<string, unknown>): ReadDeckToolParameters {
    return validateToolParams<ReadDeckToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
