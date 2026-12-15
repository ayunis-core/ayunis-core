import {
  MAX_SPREADSHEET_COLUMNS,
  MAX_SPREADSHEET_ROWS,
} from '@ayunis/spreadsheet-format';
import { createAjv } from 'src/common/validators/ajv.factory';
import { assertSameSheetFormulas } from 'src/domain/tools/domain/tools/spreadsheet-formula-params';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

const createSpreadsheetToolParameters = {
  type: 'object' as const,
  properties: {
    title: {
      type: 'string' as const,
      description: 'The title of the spreadsheet to create',
    },
    data_source_id: {
      type: 'string' as const,
      description:
        'UUID of a CSV data source in this conversation to import as the complete spreadsheet. The CSV header becomes the columns and every row is copied server-side. Cell values are kept as text, except that empty cells become null and plain numbers (including German amounts like 1.234,56) become numbers; zero-padded values and values with more than 15 significant digits stay text. Values starting with "=" become formulas and must use the same English formula syntax as rows. Omit columns and rows when using this.',
    },
    source_snapshot_id: {
      type: 'string' as const,
      minLength: 1,
      maxLength: 128,
      description:
        'Opaque source snapshot ID returned by excel__read_range. Pass it exactly unchanged only when this spreadsheet is a transformed replacement of that read range.',
    },
    columns: {
      type: 'array' as const,
      items: { type: 'string' as const },
      minItems: 1,
      maxItems: MAX_SPREADSHEET_COLUMNS,
      description:
        'The column header labels, in order. Required unless data_source_id is given.',
    },
    rows: {
      type: 'array' as const,
      maxItems: MAX_SPREADSHEET_ROWS,
      items: {
        type: 'array' as const,
        items: {
          anyOf: [
            { type: 'string' as const },
            { type: 'number' as const },
            { type: 'boolean' as const },
            { type: 'null' as const },
          ],
        },
      },
      description:
        'Required unless data_source_id is given. Each row is an array of cells in column order. Use numbers for numeric values, true or false for logical constants, strings for text, and null for empty cells. A string starting with "=" is an Excel formula in English syntax: English function names and commas between arguments, e.g. "=IFERROR(ROUND(B2/C2,2),0)", also when the conversation is in another language. With source_snapshot_id, formulas use the actual worksheet coordinates. Otherwise headers are row 1 and the first data row is row 2.',
    },
  },
  required: ['title'],
  additionalProperties: false,
} as const satisfies JSONSchema;

export type CreateSpreadsheetToolParameters = FromSchema<
  typeof createSpreadsheetToolParameters
>;

export class CreateSpreadsheetTool extends Tool {
  constructor() {
    super({
      name: ToolType.CREATE_SPREADSHEET,
      description:
        'Create a new spreadsheet with tabular data that the user can view, edit in a grid, and export to Excel (.xlsx) or CSV. Use this when the user asks for a table, budget, list, or dataset they will want to edit or export. For a quick illustrative table inside an answer, prefer an inline markdown table instead. Prefer Excel formulas (cells starting with "=") over pre-computed totals so derived values stay correct when the user edits the data. If a CSV data source is already available, pass its data_source_id to import every row server-side.',
      parameters: createSpreadsheetToolParameters,
      type: ToolType.CREATE_SPREADSHEET,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): CreateSpreadsheetToolParameters {
    const ajv = createAjv();
    const validate = ajv.compile(this.parameters);
    const valid = validate(params);
    if (!valid) {
      throw new Error(JSON.stringify(validate.errors));
    }
    const validated = params as CreateSpreadsheetToolParameters;
    assertSameSheetFormulas(validated.rows);
    return validated;
  }

  get returnsPii(): boolean {
    return false;
  }
}
