import {
  MAX_SPREADSHEET_COLUMNS,
  MAX_SPREADSHEET_ROWS,
} from '@ayunis/spreadsheet-format';
import { createAjv } from 'src/common/validators/ajv.factory';
import { assertSameSheetFormulas } from 'src/domain/tools/domain/tools/spreadsheet-formula-params';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';

const updateSpreadsheetToolParameters = {
  type: 'object' as const,
  properties: {
    artifact_id: {
      type: 'string' as const,
      description: 'The UUID of the existing spreadsheet artifact to update',
    },
    columns: {
      type: 'array' as const,
      items: { type: 'string' as const },
      minItems: 1,
      maxItems: MAX_SPREADSHEET_COLUMNS,
      description: 'The complete column header labels, in order',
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
        'The complete data rows. Each row is an array of cells in column order. Use numbers for numeric values, true or false for logical constants, and null for empty cells. A string starting with "=" is an Excel formula in English syntax (English function names, commas between arguments), e.g. "=SUM(B2:B10)" or "=ROUND(B2/C2,2)"; headers are row 1, so the first data row is row 2.',
    },
    expected_version: {
      type: 'integer' as const,
      description:
        'The version number you expect the spreadsheet to be at. Pass the version from your last create/update result. The operation will fail if the spreadsheet has been modified since.',
    },
  },
  required: ['artifact_id', 'columns', 'rows', 'expected_version'],
  additionalProperties: false,
} as const satisfies JSONSchema;

type UpdateSpreadsheetToolParameters = FromSchema<
  typeof updateSpreadsheetToolParameters
>;

export class UpdateSpreadsheetTool extends Tool {
  constructor() {
    super({
      name: ToolType.UPDATE_SPREADSHEET,
      description:
        'Update an existing spreadsheet with new columns and rows. Use this when the user asks you to modify or extend an existing spreadsheet.',
      descriptionLong:
        'Use update_spreadsheet when a spreadsheet already exists in the conversation (was previously created with create_spreadsheet). ' +
        'Use create_spreadsheet instead when the user wants a brand new spreadsheet. ' +
        'Always provide the complete columns and rows, not a diff — the update replaces the entire spreadsheet. ' +
        'Use numbers for numeric values, true or false for logical constants, and null for empty cells. ' +
        'Cells starting with "=" are Excel formulas (headers are row 1, data starts at row 2); prefer formulas over pre-computed aggregates. ' +
        'You must pass expected_version with the version number from your last tool result. ' +
        'If the spreadsheet was modified by the user since then, the operation will fail.',
      parameters: updateSpreadsheetToolParameters,
      type: ToolType.UPDATE_SPREADSHEET,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): UpdateSpreadsheetToolParameters {
    const ajv = createAjv();
    const validate = ajv.compile(this.parameters);
    const valid = validate(params);
    if (!valid) {
      throw new Error(JSON.stringify(validate.errors));
    }
    const validated = params as UpdateSpreadsheetToolParameters;
    assertSameSheetFormulas(validated.rows);
    return validated;
  }

  get returnsPii(): boolean {
    return false;
  }
}
