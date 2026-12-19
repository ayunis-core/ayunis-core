import { SpreadsheetContent } from 'src/domain/artifacts/domain/value-objects/spreadsheet-content';
import { uniqueColumnNames } from 'src/domain/artifacts/domain/unique-column-names';
import {
  SpreadsheetEvaluator,
  type EvaluatedCell,
} from 'src/domain/artifacts/application/util/evaluate-spreadsheet.util';

export interface SpreadsheetValues {
  columns: string[];
  rows: EvaluatedCell[][];
}

/**
 * The values a spreadsheet shows as dataset: formulas evaluated, every row
 * padded or cut to the column count, and column names made unique.
 *
 * @throws InvalidSpreadsheetContentError for invalid stored content and
 * SpreadsheetEvaluationBudgetExceededError for sheets too costly to evaluate.
 */
export function evaluateSpreadsheetValues(content: string): SpreadsheetValues {
  const sheet = SpreadsheetContent.parse(content);
  const width = sheet.columns.length;
  const rows = new SpreadsheetEvaluator(sheet)
    .evaluate()
    .map((row) =>
      Array.from({ length: width }, (_, index) => row[index] ?? null),
    );
  return { columns: uniqueColumnNames(sheet.columns), rows };
}
