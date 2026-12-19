import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const checkArtifactToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the JSX artifact to check',
    },
    version: {
      type: 'integer' as const,
      minimum: 1,
      description:
        'The version to check, from your latest create_jsx, update_jsx or edit_jsx result. Defaults to the current version.',
    },
  },
  required: ['artifact_id'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CheckArtifactToolParameters = FromSchema<
  typeof checkArtifactToolParameters
>;

/**
 * Renders a JSX artifact in the user's browser and reports what went wrong.
 * The web chat posts the diagnostics as the call's result, with a screenshot
 * for a model that can view images outside anonymous chats.
 */
export class CheckArtifactTool extends Tool {
  constructor() {
    super({
      name: ToolType.CHECK_ARTIFACT,
      description:
        "Render a version of a JSX artifact in the user's browser, the way the user sees it, and report what went wrong: runtime errors, imports that failed, and datasets the code reads that are unavailable or not bound. " +
        'If you can view images, the result also has a screenshot of the rendered artifact at 1280 px width. ' +
        'Call it after every create_jsx, update_jsx and edit_jsx with the artifact ID and the version from that result.',
      parameters: checkArtifactToolParameters,
      type: ToolType.CHECK_ARTIFACT,
    });
  }

  validateParams(params: Record<string, unknown>): CheckArtifactToolParameters {
    return validateToolParams<CheckArtifactToolParameters>(
      this.parameters,
      params,
    );
  }

  /** Error messages can quote the user's data. */
  get returnsPii(): boolean {
    return true;
  }
}
