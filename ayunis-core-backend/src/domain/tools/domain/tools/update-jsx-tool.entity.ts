import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import {
  jsxDatasetsParameter,
  jsxRemoveDatasetsParameter,
} from 'src/domain/tools/domain/tools/jsx-dataset-params';

const updateJsxToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the existing JSX artifact to update',
    },
    content: {
      type: 'string' as const,
      description:
        'The full updated source. Provide the complete module, not just the changes. Same rules as create_jsx: follow the JSX artifact reference, `export default` the component and import only the modules it lists.',
    },
    expected_version: {
      type: 'integer' as const,
      description:
        'The version number you expect the artifact to be at: the version from your latest create_jsx, update_jsx, edit_jsx or read_jsx result, or the current version shown in the list of available JSX artifacts in the tool descriptions. The operation fails if the artifact has changed since.',
    },
    datasets: jsxDatasetsParameter,
    remove_datasets: jsxRemoveDatasetsParameter,
  },
  required: ['artifact_id', 'content', 'expected_version'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type UpdateJsxToolParameters = FromSchema<typeof updateJsxToolParameters>;

export class UpdateJsxTool extends Tool {
  constructor() {
    super({
      name: ToolType.UPDATE_JSX,
      description:
        'Replace the whole source of an existing JSX artifact, creating a new version. Use it to rewrite most of the component; for targeted changes use edit_jsx.',
      descriptionLong:
        'Use update_jsx when a JSX artifact already exists in the conversation (was previously created with create_jsx). ' +
        'Use create_jsx instead when the user wants a brand new component. ' +
        'Always provide the full updated source, not a partial diff. For changes to a few passages, edit_jsx is faster and cannot drop unrelated code. ' +
        'Datasets bound earlier stay bound unless you replace or remove them. ' +
        'If the operation fails with a version conflict, call read_jsx and retry with the current version.',
      parameters: updateJsxToolParameters,
      type: ToolType.UPDATE_JSX,
    });
  }

  validateParams(params: Record<string, unknown>): UpdateJsxToolParameters {
    return validateToolParams<UpdateJsxToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
