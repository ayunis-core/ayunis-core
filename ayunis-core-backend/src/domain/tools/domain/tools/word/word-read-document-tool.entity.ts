import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const parameters = {
  type: 'object',
  properties: {
    target: {
      type: 'string',
      enum: ['body', 'selection'],
      description: 'Read the open document body or the current selection.',
    },
  },
  required: ['target'],
  additionalProperties: false,
} as const satisfies JSONSchema;

export class WordReadDocumentTool extends Tool {
  constructor() {
    super({
      name: ToolType.WORD_READ_DOCUMENT,
      type: ToolType.WORD_READ_DOCUMENT,
      description:
        'Read one bounded target in the open Word document. Returns document text with headings, list items and tables. Use body for general questions about this document and selection when the user explicitly refers to selected text.',
      parameters,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): FromSchema<typeof parameters> {
    return validateToolParams(this.parameters, params);
  }

  get returnsPii(): boolean {
    return true;
  }
}
