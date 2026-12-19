import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import {
  INSPECT_DATA_SAMPLE_ROWS,
  InspectDataTool,
} from 'src/domain/tools/domain/tools/inspect-data-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { AuthorizedCsvSourceResolverService } from 'src/domain/tools/application/services/authorized-csv-source-resolver.service';
import { FindSpreadsheetValuesUseCase } from 'src/domain/artifacts/application/use-cases/find-spreadsheet-values/find-spreadsheet-values.use-case';
import { FindSpreadsheetValuesQuery } from 'src/domain/artifacts/application/use-cases/find-spreadsheet-values/find-spreadsheet-values.query';
import { ApplicationError } from 'src/common/errors/base.error';
import { uniqueColumnNames } from 'src/domain/artifacts/domain/unique-column-names';
import { validateJsxToolInput } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import { toSpreadsheetCell } from 'src/domain/tools/application/util/csv-cell.util';
import {
  describeTable,
  type InspectedTable,
} from 'src/domain/tools/application/util/inspect-data.util';
import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';

/**
 * Shows the model the shape of a data source or spreadsheet, never all of
 * its rows. The sample rows are data, so the tool reports PII and anonymous
 * chats mask the result.
 */
@Injectable()
export class InspectDataToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(InspectDataToolHandler.name);

  constructor(
    private readonly authorizedCsvSourceResolver: AuthorizedCsvSourceResolverService,
    private readonly findSpreadsheetValuesUseCase: FindSpreadsheetValuesUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: InspectDataTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing inspect_data tool');

    const validated = validateJsxToolInput(tool, input);
    const table = validated.data_source_id
      ? await this.inspectDataSource(
          validated.data_source_id as UUID,
          context.threadId,
          tool.name,
        )
      : await this.inspectSpreadsheet(
          validated.spreadsheet_artifact_id as UUID,
          tool.name,
        );
    return serializeWithinBudget(table);
  }

  private async inspectDataSource(
    sourceId: UUID,
    threadId: UUID,
    toolName: string,
  ): Promise<InspectedTable> {
    const [source] = await this.authorizedCsvSourceResolver
      .resolve({ threadId, sourceIds: [sourceId] })
      .catch((error: unknown) => {
        throw new ToolExecutionFailedError({
          toolName,
          message: error instanceof Error ? error.message : 'Unknown error',
          exposeToLLM: true,
        });
      });
    return describeTable({
      source: { kind: 'data_source', id: source.id, name: source.name },
      columns: uniqueColumnNames(source.data.headers),
      rowCount: source.data.rows.length,
      rows: source.data.rows,
      toCell: toSpreadsheetCell,
    });
  }

  private async inspectSpreadsheet(
    artifactId: UUID,
    toolName: string,
  ): Promise<InspectedTable> {
    const values = await this.findSpreadsheetValuesUseCase
      .execute(new FindSpreadsheetValuesQuery({ artifactId }))
      .catch((error: unknown) => {
        throw this.toToolError(error, toolName);
      });
    return describeTable({
      source: {
        kind: 'spreadsheet',
        id: artifactId,
        name: values.title,
        version: values.versionNumber,
      },
      columns: values.columns,
      rowCount: values.rows.length,
      rows: values.rows,
      toCell: (cell) => cell,
    });
  }

  private toToolError(
    error: unknown,
    toolName: string,
  ): ToolExecutionFailedError {
    if (error instanceof ApplicationError && error.statusCode < 500) {
      return new ToolExecutionFailedError({
        toolName,
        message: error.message,
        exposeToLLM: true,
      });
    }
    this.logger.error({ err: error }, 'Failed to execute inspect_data tool');
    return new ToolExecutionFailedError({
      toolName,
      message: error instanceof Error ? error.message : 'Unknown error',
      exposeToLLM: false,
    });
  }
}

/**
 * Wide tables or long texts drop sample rows until the result fits, then
 * list only the leading columns that fit.
 */
function serializeWithinBudget(table: InspectedTable): string {
  for (let rows = INSPECT_DATA_SAMPLE_ROWS; rows >= 0; rows--) {
    const serialized = JSON.stringify({
      ...table,
      sampleRows: table.sampleRows.slice(0, rows),
    });
    if (serialized.length < MAX_ANONYMOUS_TOOL_RESULT_LENGTH) return serialized;
  }
  const withColumns = (count: number) =>
    JSON.stringify({
      ...table,
      columns: table.columns.slice(0, count),
      sampleRows: [],
      note: 'The table has too many columns to list them all.',
    });
  let fitting = 0;
  let tooMany = table.columns.length;
  while (tooMany - fitting > 1) {
    const count = Math.floor((fitting + tooMany) / 2);
    if (withColumns(count).length < MAX_ANONYMOUS_TOOL_RESULT_LENGTH) {
      fitting = count;
    } else {
      tooMany = count;
    }
  }
  return withColumns(fitting);
}
