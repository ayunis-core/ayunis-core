import { ALLOWED_MODULES } from '@ayunis/artifact-sandbox/reference';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { jsxDatasetsParameter } from 'src/domain/tools/domain/tools/jsx-dataset-params';

const createJsxToolParameters = {
  type: 'object' as const,
  properties: {
    title: {
      type: 'string' as const,
      description: 'The title of the JSX artifact to create',
    },
    content: {
      type: 'string' as const,
      description: `The full source of one React module, following the JSX artifact reference: \`export default\` the component to render; it is mounted automatically. Import only from ${ALLOWED_MODULES.join(', ')}. Style with Tailwind classes and the Ayunis theme tokens. No network calls and no access to the parent window. Do not wrap the source in code fences.`,
    },
    datasets: jsxDatasetsParameter,
  },
  required: ['title', 'content'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type CreateJsxToolParameters = FromSchema<typeof createJsxToolParameters>;

export class CreateJsxTool extends Tool {
  constructor() {
    super({
      name: ToolType.CREATE_JSX,
      description: `Create a new interactive React artifact that the user opens as an interactive view next to the chat: a dashboard, an interactive diagram, a widget, a landing page or a clickable mockup. Build it from the Ayunis kit, recharts charts, lucide icons and React Flow diagrams as described in the JSX artifact reference; no other libraries and no network calls. Bind the data the component shows with datasets instead of pasting it into the code; call inspect_data first to learn the columns of a data source or spreadsheet. Do not use this for regular conversational answers, for text documents (use create_document), for a single chart (use bar_chart, line_chart or pie_chart) or for a static flowchart (use create_diagram).`,
      parameters: createJsxToolParameters,
      type: ToolType.CREATE_JSX,
    });
  }

  validateParams(params: Record<string, unknown>): CreateJsxToolParameters {
    return validateToolParams<CreateJsxToolParameters>(this.parameters, params);
  }

  get returnsPii(): boolean {
    return false;
  }
}
