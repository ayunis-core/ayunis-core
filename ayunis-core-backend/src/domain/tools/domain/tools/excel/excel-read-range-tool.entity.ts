import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

const excelReadRangeToolParameters = {
  type: 'object' as const,
  properties: {
    target: {
      type: 'string' as const,
      enum: ['selection', 'table', 'range', 'used_range'] as const,
      description:
        'The bounded workbook target to read: the current selection, one named table, one explicit A1 range, or the values-only used range of one worksheet.',
    },
    worksheetName: {
      type: 'string' as const,
      minLength: 1,
      description:
        'Worksheet name for range or used_range. Omit to use the active worksheet.',
    },
    tableName: {
      type: 'string' as const,
      minLength: 1,
      description: 'Exact table name. Required only when target is table.',
    },
    address: {
      type: 'string' as const,
      minLength: 1,
      maxLength: 8192,
      pattern:
        '^\\$?[A-Za-z]{1,3}\\$?[1-9][0-9]*(?::\\$?[A-Za-z]{1,3}\\$?[1-9][0-9]*)?$',
      description:
        'A1-style range address such as A1:D20. Required only when target is range.',
    },
  },
  required: ['target'] as const,
  additionalProperties: false,
} as const satisfies JSONSchema;

export type ExcelReadRangeToolParameters = FromSchema<
  typeof excelReadRangeToolParameters
>;

function rejectPresent(
  params: ExcelReadRangeToolParameters,
  property: 'worksheetName' | 'tableName' | 'address',
): void {
  if (params[property] !== undefined) {
    throw new Error(
      `Invalid parameters: target '${params.target}' does not accept '${property}'`,
    );
  }
}

function validateTargetFields(params: ExcelReadRangeToolParameters): void {
  if (params.target === 'selection') {
    rejectPresent(params, 'worksheetName');
    rejectPresent(params, 'tableName');
    rejectPresent(params, 'address');
  } else if (params.target === 'table') {
    if (!params.tableName) {
      throw new Error(
        "Invalid parameters: target 'table' requires 'tableName'",
      );
    }
    rejectPresent(params, 'worksheetName');
    rejectPresent(params, 'address');
  } else if (params.target === 'range') {
    if (!params.address) {
      throw new Error("Invalid parameters: target 'range' requires 'address'");
    }
    rejectPresent(params, 'tableName');
  } else {
    rejectPresent(params, 'tableName');
    rejectPresent(params, 'address');
  }
}

export class ExcelReadRangeTool extends Tool {
  constructor() {
    super({
      name: ToolType.EXCEL_READ_RANGE,
      description:
        'Read one bounded target from the open Excel workbook. Returns worksheet and range metadata, calculated values, display text, formulas, cell types, and table headers when applicable. Use selection for what the user selected, table for one exact named table, range for one explicit A1 address, or used_range for one worksheet. Oversized and hidden targets are refused; nothing is changed.',
      parameters: excelReadRangeToolParameters,
      type: ToolType.EXCEL_READ_RANGE,
    });
  }

  validateParams(
    params: Record<string, unknown>,
  ): ExcelReadRangeToolParameters {
    const validated = validateToolParams<ExcelReadRangeToolParameters>(
      this.parameters,
      params,
    );
    validateTargetFields(validated);
    return validated;
  }

  get returnsPii(): boolean {
    return true;
  }
}
