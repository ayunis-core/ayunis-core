import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const askUserToolParameters = {
  type: 'object' as const,
  properties: {
    questions: {
      type: 'array' as const,
      description:
        'The questions, shown one at a time in one card. Keep it to a few.',
      minItems: 1,
      items: {
        type: 'object' as const,
        properties: {
          question: {
            type: 'string' as const,
            description:
              "The question, short and in the language of the chat. Don't say in it whether several answers may be picked: the card shows that.",
          },
          options: {
            type: 'array' as const,
            description:
              'A few short, concrete answers the user can pick. Don\'t add "Other": a free-text option is always shown last.',
            items: { type: 'string' as const },
          },
          multiSelect: {
            type: 'boolean' as const,
            description:
              'Whether the user may pick several options; false when exactly one answer fits.',
          },
        },
        required: ['question', 'options', 'multiSelect'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type AskUserToolParameters = FromSchema<typeof askUserToolParameters>;

/** Closes „Sie" as „Sie“: the plain quote the model closed it with ends the JSON string early. */
function closeGermanQuotes(text: string): string {
  let result = '';
  let open = false;
  for (const char of text) {
    if (open && char === '"') {
      result += '“';
      open = false;
      continue;
    }
    if (char === '„') open = true;
    else if (char === '“' || char === '”' || char === '\n') open = false;
    result += char;
  }
  return result;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Models now and then send the nested questions as a JSON string, in German
 * often with quotes that break it. The card parses them the same way
 * (`ayunis-core-frontend/src/features/chat-ask-user/model/ask-user.ts` and the embedded counterpart).
 */
export function withParsedQuestions(
  params: Record<string, unknown>,
): Record<string, unknown> {
  if (typeof params.questions !== 'string') return params;
  const questions =
    parseJson(params.questions) ??
    parseJson(closeGermanQuotes(params.questions));
  return questions === undefined ? params : { ...params, questions };
}

/**
 * Shows the user a card with questions to answer by picking options or in
 * their own words. The client posts the answer as the call's result.
 */
export class AskUserTool extends Tool {
  constructor() {
    super({
      name: ToolType.ASK_USER,
      description:
        'Ask the user a few questions. The card shows them one at a time, each as a list of your options ' +
        '(checkboxes when several may be picked, otherwise radio buttons) with a free-text option last. ' +
        'Use it instead of asking in text whenever likely answers can be offered as options. Your reply ends with the call, ' +
        "so write any lead-in before it and don't repeat the questions in text. The result is JSON: per question the picked " +
        'options ("selected") and the user\'s own words ("text"), or, when the user answered in the chat instead, their "reply".',
      parameters: askUserToolParameters,
      type: ToolType.ASK_USER,
    });
  }

  validateParams(params: Record<string, unknown>): AskUserToolParameters {
    return validateToolParams<AskUserToolParameters>(
      this.parameters,
      withParsedQuestions(params),
    );
  }

  get returnsPii(): boolean {
    return true;
  }
}
