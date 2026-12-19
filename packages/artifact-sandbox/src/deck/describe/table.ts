import type {
  DescribedColor,
  TableCellDescription,
  TableObject,
} from '../../slide-description';
import { borderOf, SIDES } from './box';
import { describeColor, fade } from './colors';
import { px, type ToStage } from './geometry';
import {
  collectRuns,
  lineHeight,
  paragraphAlign,
  paragraphsFrom,
} from './runs';

// Collapsed borders put neighbouring cells' edges a pixel or so apart.
const EDGE_TOLERANCE = 2;

interface TableContext {
  readonly toStage: ToStage;
  readonly opacity: number;
}

/** A cell shows the first background of the cell, its row, its row group or the table. */
function cellFill(cell: Element, opacity: number): DescribedColor | null {
  for (
    let element: Element | null = cell;
    element;
    element = element.parentElement
  ) {
    const color = describeColor(getComputedStyle(element).backgroundColor);
    if (color) return fade(color, opacity);
    if (element.localName === 'table') break;
  }
  return null;
}

function verticalAlign(
  style: CSSStyleDeclaration,
): TableCellDescription['valign'] {
  if (style.verticalAlign === 'middle') return 'middle';
  if (style.verticalAlign === 'bottom') return 'bottom';
  return 'top';
}

function describeCell(
  cell: HTMLTableCellElement,
  span: { colspan: number; rowspan: number },
  { opacity }: TableContext,
  embedded: Element[],
): TableCellDescription {
  const style = getComputedStyle(cell);
  const collected = collectRuns([...cell.childNodes], cell, opacity, {
    tokens: [],
    embedded,
    flattenBlocks: true,
  });
  const [top, right, bottom, left] = SIDES.map((side) =>
    borderOf(style, side, opacity),
  );
  return {
    paragraphs: paragraphsFrom(collected.tokens, {
      align: paragraphAlign(style),
      lineHeight: lineHeight(style),
      spaceBefore: 0,
      bullet: null,
    }),
    fill: cellFill(cell, opacity),
    borders: [top, right, bottom, left],
    insets: {
      top: px(style.paddingTop),
      right: px(style.paddingRight),
      bottom: px(style.paddingBottom),
      left: px(style.paddingLeft),
    },
    valign: verticalAlign(style),
    ...span,
  };
}

/** The x positions where columns start and end, from every cell's edges. */
function columnEdges(cells: readonly { x: number; right: number }[]): number[] {
  const edges: number[] = [];
  for (const position of cells
    .flatMap(({ x, right }) => [x, right])
    .sort((a, b) => a - b)) {
    const last = edges.at(-1);
    if (last === undefined || position - last > EDGE_TOLERANCE) {
      edges.push(position);
    }
  }
  return edges;
}

function edgeIndex(edges: readonly number[], position: number): number {
  return edges.findIndex((edge) => Math.abs(edge - position) <= EDGE_TOLERANCE);
}

/**
 * A table with its columns' widths, its rows' heights and each cell's text,
 * fill, borders and padding. Column spans come from where the cells start
 * and end; row spans from the cells.
 */
export function describeTable(
  table: HTMLTableElement,
  context: TableContext,
): { table: TableObject; embedded: Element[] } | null {
  const rows = [...table.rows].filter((row) => row.cells.length > 0);
  if (rows.length === 0) return null;
  const { toStage } = context;
  const placed = rows.map((row) =>
    [...row.cells].map((cell) => {
      const box = toStage(cell.getBoundingClientRect());
      return { cell, x: box.x, right: box.x + box.width };
    }),
  );
  const edges = columnEdges(placed.flat());
  const embedded: Element[] = [];
  const described = rows.map((row, index) => ({
    height: toStage(row.getBoundingClientRect()).height,
    cells: placed[index].map(({ cell, x, right }) =>
      describeCell(
        cell,
        {
          colspan: Math.max(1, edgeIndex(edges, right) - edgeIndex(edges, x)),
          rowspan: Math.max(1, cell.rowSpan),
        },
        context,
        embedded,
      ),
    ),
  }));
  return {
    table: {
      kind: 'table',
      box: toStage(table.getBoundingClientRect()),
      columnWidths: edges.slice(1).map((edge, index) => edge - edges[index]),
      rows: described,
    },
    embedded,
  };
}
