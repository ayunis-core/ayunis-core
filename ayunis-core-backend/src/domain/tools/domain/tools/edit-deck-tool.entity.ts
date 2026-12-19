import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import {
  deckDatasetsParameter,
  jsxRemoveDatasetsParameter,
} from 'src/domain/tools/domain/tools/jsx-dataset-params';
import {
  deckImagesParameter,
  deckRemoveImagesParameter,
} from 'src/domain/tools/domain/tools/deck-image-params';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const DECK_OPERATION_KINDS = [
  'add',
  'replace',
  'edit',
  'delete',
  'move',
] as const;

const editDeckToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the deck to change',
    },
    expected_version: {
      type: 'integer' as const,
      description:
        'The version you expect the deck to be at: the version from your latest create_deck, edit_deck or read_deck result, or the current version shown in the list of available decks in the tool descriptions. The call fails if the deck has changed since.',
    },
    operations: {
      type: 'array' as const,
      maxItems: DECK_LIMITS.maxSlides * 2,
      description:
        'Slide operations, applied in order; each sees the deck as the operations before it left it. ' +
        'add: code, optional position (default: at the end). ' +
        'replace: slide_id, code (the slide keeps its ID). ' +
        'edit: slide_id, old_text, new_text (old_text must occur exactly once in that slide). ' +
        'delete: slide_id. ' +
        'move: slide_id, position. ' +
        'Positions count from 1 and name the place the slide has afterwards.',
      items: {
        type: 'object' as const,
        properties: {
          op: {
            type: 'string' as const,
            enum: DECK_OPERATION_KINDS,
          },
          slide_id: {
            type: 'string' as const,
            description: 'The slide to replace, edit, delete or move',
          },
          position: {
            type: 'integer' as const,
            minimum: 1,
            description: 'For add and move: the slide position afterwards',
          },
          code: {
            type: 'string' as const,
            description:
              "For add and replace: the slide's full React module, as in create_deck",
          },
          old_text: {
            type: 'string' as const,
            description:
              'For edit: the exact code to replace, including whitespace; it must occur exactly once in the slide',
          },
          new_text: {
            type: 'string' as const,
            description: 'For edit: the replacement code',
          },
        },
        required: ['op'],
        additionalProperties: false,
      },
    },
    datasets: deckDatasetsParameter,
    remove_datasets: jsxRemoveDatasetsParameter,
    images: deckImagesParameter,
    remove_images: deckRemoveImagesParameter,
  },
  required: ['artifact_id', 'expected_version', 'operations'],
  additionalProperties: false,
} as const satisfies JSONSchema;

export type EditDeckToolParameters = FromSchema<typeof editDeckToolParameters>;

export class EditDeckTool extends Tool {
  constructor() {
    super({
      name: ToolType.EDIT_DECK,
      description:
        'Change a deck slide by slide: add, replace, edit (search and replace inside one slide), delete and move slides. One call creates one new version; slides you do not name stay exactly as they are.',
      descriptionLong:
        'Use edit_deck for every change to an existing deck. ' +
        'For a small change in one slide, use an edit operation with old_text copied exactly from the slide; to rewrite a slide, replace it. ' +
        'Put all changes of one request into one call, so they become one version. Either all operations apply or none. ' +
        'If you do not have the current code of a slide in the conversation, for example because earlier messages were summarized, call read_deck with its slide ID first. ' +
        'To point the slides at new data or other images without changing code, pass datasets or images (or remove_datasets, remove_images) and an empty operations list. ' +
        'The result names the new version and the slides that were added, changed, deleted or moved. edit_deck only changes decks.',
      parameters: editDeckToolParameters,
      type: ToolType.EDIT_DECK,
    });
  }

  validateParams(params: Record<string, unknown>): EditDeckToolParameters {
    return validateToolParams<EditDeckToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
