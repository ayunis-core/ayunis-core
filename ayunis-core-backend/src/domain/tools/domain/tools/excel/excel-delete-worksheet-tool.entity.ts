import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const excelDeleteWorksheetToolParameters = {
  type: 'object' as const,
  properties: {
    worksheetName: {
      type: 'string' as const,
      minLength: 1,
      description:
        'Exact name of the existing worksheet to delete, as the user named it or excel__read_range returned it.',
    },
  },
  required: ['worksheetName'] as const,
  additionalProperties: false,
} as const satisfies JSONSchema;

export type ExcelDeleteWorksheetToolParameters = FromSchema<
  typeof excelDeleteWorksheetToolParameters
>;

export class ExcelDeleteWorksheetTool extends Tool {
  constructor() {
    super({
      name: ToolType.EXCEL_DELETE_WORKSHEET,
      description:
        'Propose deleting one worksheet tab from the open Excel workbook. Use only when the user explicitly asks to delete or remove a worksheet. Nothing is deleted until the user reviews and confirms it in the pane, and Ayunis Core cannot restore a deleted worksheet.',
      parameters: excelDeleteWorksheetToolParameters,
      type: ToolType.EXCEL_DELETE_WORKSHEET,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): ExcelDeleteWorksheetToolParameters {
    return validateToolParams<ExcelDeleteWorksheetToolParameters>(
      this.parameters,
      params,
    );
  }

  get returnsPii(): boolean {
    return false;
  }
}
