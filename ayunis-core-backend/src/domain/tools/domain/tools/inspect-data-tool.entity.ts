import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { FromSchema, JSONSchema } from 'json-schema-to-ts';
import { Tool } from 'src/domain/tools/domain/tool.entity';

export const INSPECT_DATA_SAMPLE_ROWS = 5;

const inspectDataToolParameters = {
  type: 'object' as const,
  properties: {
    data_source_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description:
        'ID of a CSV data source in this conversation (an uploaded CSV or Excel sheet, or a code_execution output).',
    },
    spreadsheet_artifact_id: {
      type: 'string' as const,
      format: 'uuid' as const,
      description: 'ID of a spreadsheet artifact.',
    },
  },
  additionalProperties: false,
} as const satisfies JSONSchema;

export type InspectDataToolParameters = FromSchema<
  typeof inspectDataToolParameters
>;

export class InspectDataTool extends Tool {
  constructor() {
    super({
      name: ToolType.INSPECT_DATA,
      description: `Look at the structure of a CSV data source or a spreadsheet artifact before you build an interactive artifact or a deck on it: its columns with their types, the row count and the first ${INSPECT_DATA_SAMPLE_ROWS} rows. Give exactly one of data_source_id or spreadsheet_artifact_id.`,
      descriptionLong:
        `inspect_data returns the column names, a type per column (number, text, boolean, empty or mixed), the row count and the first ${INSPECT_DATA_SAMPLE_ROWS} rows. ` +
        'Spreadsheet formulas are evaluated. Use it to write the component or slide against the real column names and types, then bind the data with the datasets parameter of create_jsx, update_jsx, edit_jsx, create_deck or edit_deck. ' +
        'It never returns all rows: for totals, statistics or other calculations over the data use code_execution.',
      parameters: inspectDataToolParameters,
      type: ToolType.INSPECT_DATA,
    });
  }

  validateParams(params: Record<string, unknown>): InspectDataToolParameters {
    const validated = validateToolParams<InspectDataToolParameters>(
      this.parameters,
      params,
    );
    const given = [
      validated.data_source_id,
      validated.spreadsheet_artifact_id,
    ].filter((value) => value !== undefined);
    if (given.length !== 1) {
      throw new Error(
        'Give exactly one of data_source_id or spreadsheet_artifact_id.',
      );
    }
    return validated;
  }

  /** Sample rows carry the data itself, so anonymous chats mask them. */
  get returnsPii(): boolean {
    return true;
  }
}
