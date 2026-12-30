import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

const createDiagramToolParameters = {
  type: 'object' as const,
  properties: {
    title: {
      type: 'string' as const,
      description: 'The title of the diagram to create',
    },
    content: {
      type: 'string' as const,
      description:
        'The full mermaid source of the diagram. Start with a mermaid diagram declaration (e.g. "flowchart TD", "sequenceDiagram", "erDiagram"). Do not wrap in code fences.',
    },
  },
  required: ['title', 'content'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CreateDiagramToolParameters = FromSchema<
  typeof createDiagramToolParameters
>;

export class CreateDiagramTool extends Tool {
  constructor() {
    super({
      name: ToolType.CREATE_DIAGRAM,
      description:
        'Create a new diagram that the user can view, edit and export: a sequence diagram, entity-relationship diagram, class diagram, flowchart, or similar — anything expressed as mermaid source. Do not use this for regular conversational answers, whose flowcharts are visuals in the answer, or for text documents (use create_document instead).',
      parameters: createDiagramToolParameters,
      type: ToolType.CREATE_DIAGRAM,
    });
  }

  validateParams(params: Record<string, unknown>): CreateDiagramToolParameters {
    return validateToolParams<CreateDiagramToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
