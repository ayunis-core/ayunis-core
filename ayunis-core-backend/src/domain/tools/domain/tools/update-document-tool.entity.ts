import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

const updateDocumentToolParameters = (asProposal: boolean) =>
  ({
    type: 'object' as const,
    properties: {
      artifact_id: {
        type: 'string' as const,
        description: 'The UUID of the existing artifact (document) to update',
      },
      content: {
        type: 'string' as const,
        description:
          'The full updated HTML content of the document. Provide the complete document content, not just the changes.',
      },
      expected_version: {
        type: 'integer' as const,
        description: asProposal
          ? 'Pass the version returned when creating or revising this proposal. The update fails if the stored version has changed.'
          : 'The version number you expect the document to be at. Pass the version from your last create/update/edit result, or from read_document. The operation will fail if the document has been modified since.',
      },
      letterhead_id: {
        type: 'string' as const,
        description:
          'Optional UUID of the letterhead (Briefpapier) to apply as background when exporting to PDF. Only include when the user requests a specific letterhead.',
      },
    },
    required: ['artifact_id', 'content', 'expected_version'],
    additionalProperties: false,
  }) as const satisfies JSONSchema;

type UpdateDocumentToolParameters = FromSchema<
  ReturnType<typeof updateDocumentToolParameters>
>;

export class UpdateDocumentTool extends Tool {
  constructor(readonly asProposal = false) {
    super({
      name: ToolType.UPDATE_DOCUMENT,
      description: asProposal
        ? 'Revise a document proposal from this chat. Use the artifact ID and version from its result and provide the complete revised HTML. This does not change the open Word document.'
        : 'Update an existing document with new content. Use this when the user asks you to modify, revise, or improve an existing document. This is the in-chat Ayunis document editor, not a document in an external system such as a wiki or document management tool; for those, use the tools of the connected integration.',
      descriptionLong: asProposal
        ? undefined
        : 'Use update_document when a document already exists in the conversation (was previously created with create_document). ' +
          'Use create_document instead when the user wants a brand new document. ' +
          'Always provide the full updated content, not a partial diff. ' +
          'For targeted changes (fixing typos, updating a section, inserting a paragraph), prefer edit_document instead — ' +
          'it is more efficient and less error-prone for small edits. ' +
          'You must pass expected_version with the version number from your last tool result or from read_document. ' +
          'If the document was modified by the user since then, the operation will fail — use read_document to get the current content first.',
      parameters: updateDocumentToolParameters(asProposal),
      type: ToolType.UPDATE_DOCUMENT,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): UpdateDocumentToolParameters {
    return validateToolParams<UpdateDocumentToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
