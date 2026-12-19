import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

const readJsxToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the JSX artifact to read',
    },
    startLine: {
      type: 'integer' as const,
      description: 'Starting line number (1-indexed). Defaults to 1.',
      minimum: 1,
      default: 1,
    },
    numLines: {
      type: 'integer' as const,
      description: 'Number of lines to read. Defaults to 500. Maximum 500.',
      minimum: 1,
      maximum: 500,
      default: 500,
    },
  },
  required: ['artifact_id'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type ReadJsxToolParameters = FromSchema<typeof readJsxToolParameters>;

export class ReadJsxTool extends Tool {
  constructor() {
    super({
      name: ToolType.READ_JSX,
      description:
        'Read the current source code and version of an existing JSX artifact. Use it before editing a JSX artifact whose current code is not in the conversation.',
      descriptionLong:
        'Use read_jsx to get the exact current source of a JSX artifact, for example when earlier messages were summarized or after a version conflict. ' +
        'Every page includes the current version — pass it as expected_version to edit_jsx or update_jsx — and the names of the datasets it reads. ' +
        'Use nextPage.startLine from a truncated result to read the next page. ' +
        'read_jsx only reads JSX artifacts.',
      parameters: readJsxToolParameters,
      type: ToolType.READ_JSX,
    });
  }

  validateParams(params: Record<string, unknown>): ReadJsxToolParameters {
    return validateToolParams<ReadJsxToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
