import type { Table, TableCell } from 'mdast';
import { oneOf, type BuildVisual } from '#/directive.ts';
import { textOf, visual } from '#/nodes.ts';
import { CHART_TYPES, type ChartType } from '#/vocabulary.ts';
import { body, skeleton, title } from './header.ts';
import { readColumns } from './table-numbers.ts';
import { asPlainTable, readTable } from './table.ts';

/** A table as a chart; one without usable numbers stays a table. */
export const chart: BuildVisual = (
  directive,
  { pending, render, isCutOff },
) => {
  if (pending) return [skeleton('chart')];
  const { label, attributes, children } = directive;
  const { table, others } = readTable(children, isCutOff);
  const series = table ? markSeries(table) : [];
  if (!table || series.length === 0) return asPlainTable(directive, render);
  const type = oneOf(CHART_TYPES, attributes.type) ?? 'bar';
  return [
    visual('visual-chart', { type: drawableAs(type, series) }, [
      ...(label ? [title(label)] : []),
      visual('visual-chart-data', {}, [table]),
      ...body(render(others)),
    ]),
  ];
};

type Series = readonly (number | null)[];

/** Marks the columns with numbers and their values on the table's cells. */
function markSeries(table: Table): Series[] {
  const [header, ...rows] = table.children;
  const names = (header?.children ?? []).slice(1);
  const columns = names.map((_, index) =>
    rows.map((row) => row.children.at(index + 1)),
  );
  const values = readColumns(
    columns.map((cells) => cells.map((cell) => (cell ? textOf(cell) : ''))),
  );
  return values.flatMap((series, column) => {
    if (!series) return [];
    mark(names[column], 'data-series', true);
    series.forEach((value, row) => {
      const cell = columns[column][row];
      if (cell && value !== null) mark(cell, 'data-value', value);
    });
    return [series];
  });
}

function mark(cell: TableCell, name: string, value: number | boolean) {
  cell.data = { ...cell.data, hProperties: { [name]: value } };
}

/** Shares need one column without negative values; bars show the rest. */
function drawableAs(type: ChartType, series: readonly Series[]): ChartType {
  if (type !== 'pie') return type;
  const values = series[0].map((value) => value ?? 0);
  const areShares =
    series.length === 1 &&
    values.every((value) => value >= 0) &&
    values.some((value) => value > 0);
  return areShares ? 'pie' : 'bar';
}
