import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const checkArtifactToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'The UUID of the JSX artifact or deck to check',
    },
    version: {
      type: 'integer' as const,
      minimum: 1,
      description:
        'The version to check, from your latest create_jsx, update_jsx, edit_jsx, create_deck or edit_deck result. Defaults to the current version.',
    },
    slide_ids: {
      type: 'array' as const,
      minItems: 1,
      maxItems: DECK_LIMITS.maxSlides,
      items: { type: 'string' as const },
      description:
        "Decks only: the IDs of the slides to check. Defaults to the slides the version changed compared with the version before, or every slide of a new deck or of a version that changed no slide's code (for example one that only rebound images or data).",
    },
  },
  required: ['artifact_id'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CheckArtifactToolParameters = FromSchema<
  typeof checkArtifactToolParameters
>;

/**
 * Renders a JSX artifact, or slides of a deck, in the user's browser and
 * reports what went wrong. The web chat posts the diagnostics as the call's
 * result, with screenshots for a model that can view images outside
 * anonymous chats.
 */
export class CheckArtifactTool extends Tool {
  constructor() {
    super({
      name: ToolType.CHECK_ARTIFACT,
      description:
        "Render a version of a JSX artifact or slides of a deck in the user's browser, the way the user sees them, and report what went wrong: runtime errors, imports that failed, and datasets the code reads that are unavailable or not bound. " +
        'For a deck, it renders each checked slide on its 1280 × 720 px stage and reports per slide also content that runs past the slide, text that does not fit its box, images that are missing or not bound, and the parts that become images in the PowerPoint export. ' +
        'If you can view images, the result also has a screenshot of the rendered artifact at 1280 px width, or of up to 4 checked slides. ' +
        'Call it after every create_jsx, update_jsx, edit_jsx, create_deck and edit_deck with the artifact ID and the version from that result.',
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
