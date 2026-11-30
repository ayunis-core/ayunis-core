const MAX_WORKSHEET_ROWS = 1_048_576;
const MAX_WORKSHEET_COLUMNS = 16_384;

type RangeCoordinates = Pick<
  Excel.Range,
  "rowIndex" | "columnIndex" | "rowCount" | "columnCount"
>;

function loadTables(range: Excel.Range): Excel.TableScopedCollection {
  const tables = range.getTables(false);
  tables.load("items/id");
  return tables;
}

export function loadTargetTables(
  worksheet: Excel.Worksheet,
  target: Excel.Range,
  { rowIndex, columnIndex, rowCount, columnCount }: RangeCoordinates,
) {
  const adjacent: Excel.TableScopedCollection[] = [];
  const nextRow = rowIndex + rowCount;
  const nextColumn = columnIndex + columnCount;
  if (rowIndex > 0) {
    adjacent.push(
      loadTables(
        worksheet.getRangeByIndexes(rowIndex - 1, columnIndex, 1, columnCount),
      ),
    );
  }
  if (columnIndex > 0) {
    adjacent.push(
      loadTables(
        worksheet.getRangeByIndexes(rowIndex, columnIndex - 1, rowCount, 1),
      ),
    );
  }
  if (nextRow < MAX_WORKSHEET_ROWS) {
    adjacent.push(
      loadTables(
        worksheet.getRangeByIndexes(nextRow, columnIndex, 1, columnCount),
      ),
    );
  }
  if (nextColumn < MAX_WORKSHEET_COLUMNS) {
    adjacent.push(
      loadTables(
        worksheet.getRangeByIndexes(rowIndex, nextColumn, rowCount, 1),
      ),
    );
  }
  return { inside: loadTables(target), adjacent };
}
