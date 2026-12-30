import type { Table, TableCell, TableRow } from 'mdast';
import type { BuildContext, Directive } from '#/directive.ts';
import { paragraph, type BlockNode } from '#/nodes.ts';

interface VisualTable {
  readonly table?: Table;
  /** The visual's content beside the table. */
  readonly others: BlockNode[];
}

/**
 * The table a visual draws. The row an answer stopped in is incomplete, and
 * a sentence right below the table is a row of one cell in Markdown.
 */
export function readTable(
  blocks: readonly BlockNode[],
  isCutOff: BuildContext['isCutOff'],
): VisualTable {
  const at = blocks.findIndex((block) => block.type === 'table');
  const table = blocks.at(at);
  if (table?.type !== 'table') return { others: [...blocks] };
  const rows = table.children.filter((row) => !isCutOff(row));
  const end = rows.map((row) => row.children.length > 1).lastIndexOf(true) + 1;
  return {
    table: { ...table, children: rows.slice(0, end) },
    others: [
      ...rows.slice(end).flatMap(sentences),
      ...blocks.filter((block) => block !== table),
    ],
  };
}

/** What a visual shows when its table has nothing to draw. */
export function asPlainTable(
  { label, children }: Directive,
  render: BuildContext['render'],
): BlockNode[] {
  return [
    ...(label ? [paragraph([{ type: 'strong', children: label }])] : []),
    ...render(children),
  ];
}

function sentences(row: TableRow): BlockNode[] {
  return row.children.map((cell: TableCell) => paragraph(cell.children));
}
