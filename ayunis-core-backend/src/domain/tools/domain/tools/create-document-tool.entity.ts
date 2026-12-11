import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

const createDocumentToolParameters = {
  type: 'object' as const,
  properties: {
    title: {
      type: 'string' as const,
      description: 'The title of the document to create',
    },
    content: {
      type: 'string' as const,
      description:
        'The full HTML content of the document. Use semantic HTML tags (h1, h2, p, ul, ol, li, strong, em, etc.)',
    },
    letterhead_id: {
      type: 'string' as const,
      description:
        'Optional UUID of the letterhead (Briefpapier) to apply as background when exporting to PDF. Only include when the user requests a specific letterhead.',
    },
  },
  required: ['title', 'content'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CreateDocumentToolParameters = FromSchema<
  typeof createDocumentToolParameters
>;

export class CreateDocumentTool extends Tool {
  constructor(readonly asProposal = false) {
    super({
      name: ToolType.CREATE_DOCUMENT,
      description: asProposal
        ? 'Draft a new document proposal for the user to review in the Word pane. Use semantic HTML. The proposal does not change the open Word document.'
        : 'Create a new document that the user can view and edit in a WYSIWYG editor. Only use this when the user explicitly asks for a document they can edit, export, or download — for example a letter, report, or formal text. Do not use this for regular conversational answers. This is the in-chat Ayunis document editor, not a document in an external system such as a wiki or document management tool; for those, use the tools of the connected integration.',
      parameters: createDocumentToolParameters,
      type: ToolType.CREATE_DOCUMENT,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): CreateDocumentToolParameters {
    return validateToolParams<CreateDocumentToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
