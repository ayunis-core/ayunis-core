import { INSPECT_DATA_SAMPLE_ROWS } from 'src/domain/tools/domain/tools/inspect-data-tool.entity';

type Cell = string | number | boolean | null;
type ColumnType = 'number' | 'text' | 'boolean' | 'empty' | 'mixed';

/** Types are inferred from this many rows, so a huge upload stays cheap. */
export const INSPECT_DATA_TYPE_ROWS = 1_000;
const MAX_SAMPLE_CELL_LENGTH = 200;

export interface InspectedTable {
  source: {
    kind: 'data_source' | 'spreadsheet';
    id: string;
    name: string;
    version?: number;
  };
  rowCount: number;
  columns: { name: string; type: ColumnType }[];
  typesFromFirstRows?: number;
  sampleRows: Cell[][];
}

export function describeTable<T>(params: {
  source: InspectedTable['source'];
  columns: readonly string[];
  rowCount: number;
  rows: readonly (readonly T[])[];
  toCell: (value: T) => Cell;
}): InspectedTable {
  const { columns, rowCount } = params;
  const typed = params.rows
    .slice(0, INSPECT_DATA_TYPE_ROWS)
    .map((row) =>
      columns.map((_, index) =>
        row[index] === undefined ? null : params.toCell(row[index]),
      ),
    );
  return {
    source: params.source,
    rowCount,
    columns: columns.map((name, index) => ({
      name,
      type: columnType(typed.map((row) => row[index])),
    })),
    ...(rowCount > INSPECT_DATA_TYPE_ROWS && {
      typesFromFirstRows: INSPECT_DATA_TYPE_ROWS,
    }),
    sampleRows: typed
      .slice(0, INSPECT_DATA_SAMPLE_ROWS)
      .map((row) => row.map(shortenCell)),
  };
}

function columnType(cells: readonly Cell[]): ColumnType {
  const types = new Set<ColumnType>();
  for (const cell of cells) {
    if (cell === null || cell === '') continue;
    if (typeof cell === 'number') types.add('number');
    else if (typeof cell === 'boolean') types.add('boolean');
    else types.add('text');
  }
  if (types.size === 0) return 'empty';
  return types.size === 1 ? [...types][0] : 'mixed';
}

function shortenCell(cell: Cell): Cell {
  return typeof cell === 'string' && cell.length > MAX_SAMPLE_CELL_LENGTH
    ? `${cell.slice(0, MAX_SAMPLE_CELL_LENGTH)}…`
    : cell;
}
