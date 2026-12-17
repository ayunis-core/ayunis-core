import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { CONFIRMED_IN_CARD } from 'src/domain/tools/domain/tools/confirmed-in-card';
import { RECORDING_TEMPLATE_INSTRUCTIONS_HINT } from 'src/domain/tools/domain/tools/recording-template-instructions-hint';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const createRecordingTemplateToolParameters = {
  type: 'object' as const,
  properties: {
    name: {
      type: 'string' as const,
      description:
        'The name of the template, at most 100 characters, such as "Ratsprotokoll"',
    },
    instructions: {
      type: 'string' as const,
      description: RECORDING_TEMPLATE_INSTRUCTIONS_HINT,
    },
    owner_type: {
      type: 'string' as const,
      enum: ['personal', 'team', 'org'],
      description:
        'Who the template belongs to: personal unless the user asks for a template of their team or of the whole organisation. The user can change it in the card.',
    },
    team_name: {
      type: 'string' as const,
      description:
        'The name of the team, as the user called it, when owner_type is team; otherwise an empty string.',
    },
  },
  required: ['name', 'instructions', 'owner_type', 'team_name'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CreateRecordingTemplateToolParameters = FromSchema<
  typeof createRecordingTemplateToolParameters
>;

export class CreateRecordingTemplateTool extends Tool {
  constructor() {
    super({
      name: ToolType.CREATE_RECORDING_TEMPLATE,
      description:
        'Display a card to create a minutes template ("Vorlage" for meeting minutes, "Protokollvorlage"). Use this when the user asks for a template for the minutes of their meetings, or describes how their minutes should look. Propose a name and instructions based on what the user described, and the owner. The user reviews and confirms the creation.' +
        ` ${CONFIRMED_IN_CARD}`,
      parameters: createRecordingTemplateToolParameters,
      type: ToolType.CREATE_RECORDING_TEMPLATE,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): CreateRecordingTemplateToolParameters {
    return validateToolParams<CreateRecordingTemplateToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
