import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import {
  jsxDatasetsParameter,
  jsxRemoveDatasetsParameter,
} from 'src/domain/tools/domain/tools/jsx-dataset-params';

const editJsxToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the existing JSX artifact to edit',
    },
    expected_version: {
      type: 'integer' as const,
      description:
        'The version number you expect the JSX artifact to be at: the version from your latest create_jsx, update_jsx, edit_jsx or read_jsx result, or the current version shown in the list of available JSX artifacts in the tool descriptions. The operation fails if the artifact has changed since.',
    },
    edits: {
      type: 'array' as const,
      description: 'Search-and-replace edits, applied in order',
      items: {
        type: 'object' as const,
        properties: {
          old_text: {
            type: 'string' as const,
            minLength: 1,
            description:
              'The exact source text to replace, including whitespace and indentation. Must match exactly one location in the current code.',
          },
          new_text: {
            type: 'string' as const,
            description: 'The replacement source text',
          },
        },
        required: ['old_text', 'new_text'],
        additionalProperties: false,
      },
      maxItems: 50,
    },
    datasets: jsxDatasetsParameter,
    remove_datasets: jsxRemoveDatasetsParameter,
  },
  required: ['artifact_id', 'expected_version', 'edits'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type EditJsxToolParameters = FromSchema<typeof editJsxToolParameters>;

export class EditJsxTool extends Tool {
  constructor() {
    super({
      name: ToolType.EDIT_JSX,
      description:
        'Change part of an existing JSX artifact with search-and-replace edits, creating a new version. Use it for targeted changes such as a label, a color, a value or one component; use update_jsx only to rewrite most of the component.',
      descriptionLong:
        'Use edit_jsx for targeted changes to an existing JSX artifact. ' +
        'Each edit replaces old_text with new_text in the current source; old_text must match the source exactly, including whitespace, and occur exactly once — add surrounding lines to make it unique. ' +
        'Edits apply in order, and either all of them apply or none. ' +
        'If you do not have the current source in the conversation, for example because earlier messages were summarized, call read_jsx first and copy old_text from its result. ' +
        'To point the component at new data without changing its code, pass datasets (or remove_datasets) and an empty edits list. ' +
        'edit_jsx only edits JSX artifacts.',
      parameters: editJsxToolParameters,
      type: ToolType.EDIT_JSX,
    });
  }

  validateParams(params: Record<string, unknown>): EditJsxToolParameters {
    return validateToolParams<EditJsxToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
