import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { USER_SYSTEM_PROMPT_MAX_LENGTH } from 'src/domain/chat-settings/domain/user-system-prompt.constants';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const setUserInstructionsToolParameters = {
  type: 'object' as const,
  properties: {
    instructions: {
      type: 'string' as const,
      description:
        'The complete personal instructions. They replace the saved ones, so include everything that should stay.',
      minLength: 1,
      maxLength: USER_SYSTEM_PROMPT_MAX_LENGTH,
      pattern: '\\S',
    },
  },
  required: ['instructions'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type SetUserInstructionsToolParameters = FromSchema<
  typeof setUserInstructionsToolParameters
>;

/** Saves the user's personal instructions, which every chat of theirs follows. */
export class SetUserInstructionsTool extends Tool {
  constructor() {
    super({
      name: ToolType.SET_USER_INSTRUCTIONS,
      description:
        "Save the user's personal instructions, which you follow in every chat of theirs and which they can edit in the settings. " +
        'Write them as instructions to yourself, in the language of the chat: who the user is (how to address them, organization, role, ' +
        'department, responsibilities, recurring tasks) and how they want to be served (tone, level of detail, output formats).',
      parameters: setUserInstructionsToolParameters,
      type: ToolType.SET_USER_INSTRUCTIONS,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): SetUserInstructionsToolParameters {
    return validateToolParams<SetUserInstructionsToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
