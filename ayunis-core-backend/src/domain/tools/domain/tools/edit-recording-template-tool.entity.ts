import type { JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { CONFIRMED_IN_CARD } from 'src/domain/tools/domain/tools/confirmed-in-card';
import { RECORDING_TEMPLATE_INSTRUCTIONS_HINT } from 'src/domain/tools/domain/tools/recording-template-instructions-hint';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

function buildParameters(templateSummaries: Map<string, string>): JSONSchema {
  const templateIdProperty: Record<string, unknown> = {
    type: 'string' as const,
    description: `The ID of the template to edit. The templates the user may edit: ${[
      ...templateSummaries,
    ]
      .map(([id, summary]) => `${id} = ${summary}`)
      .join('; ')}`,
  };
  if (templateSummaries.size > 0) {
    templateIdProperty.enum = [...templateSummaries.keys()];
  }

  return {
    type: 'object' as const,
    properties: {
      template_id: templateIdProperty,
      name: {
        type: 'string' as const,
        description:
          'The updated name of the template. Pass an empty string if unchanged.',
      },
      instructions: {
        type: 'string' as const,
        description: `${RECORDING_TEMPLATE_INSTRUCTIONS_HINT} Give the complete updated instructions, the current ones with the requested change, or an empty string if unchanged.`,
      },
      change_summary: {
        type: 'string' as const,
        description:
          'A brief summary of what was changed and why, shown to the user for review',
      },
    },
    required: ['template_id', 'name', 'instructions', 'change_summary'],
    additionalProperties: false,
  } as const satisfies JSONSchema;
}

interface EditRecordingTemplateToolParameters {
  template_id: string;
  name: string;
  instructions: string;
  change_summary: string;
}

export class EditRecordingTemplateTool extends Tool {
  /** `templateSummaries`: template ID → how the model recognises it. */
  constructor(templateSummaries = new Map<string, string>()) {
    super({
      name: ToolType.EDIT_RECORDING_TEMPLATE,
      description:
        "Display a card to edit an existing minutes template. Use this when the user asks to change one of their templates, or complains about how the minutes from a template turn out. Existing minutes don't change. Provide the template_id and the updated fields; pass an empty string for fields that are not changing. To change the instructions, start from the template's current instructions listed under template_id and keep everything the user did not ask to change. Include a brief change_summary. The user reviews and confirms the update." +
        ` ${CONFIRMED_IN_CARD}`,
      parameters: buildParameters(templateSummaries),
      type: ToolType.EDIT_RECORDING_TEMPLATE,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): EditRecordingTemplateToolParameters {
    return validateToolParams<EditRecordingTemplateToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
