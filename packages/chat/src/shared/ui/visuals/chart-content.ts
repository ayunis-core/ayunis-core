import {
  isElement,
  isText,
  type HastElement,
  type HastNode,
} from '#/shared/lib/markdown/hast.ts';
import { resolvePiiTokens } from '#/shared/lib/markdown/pii-token.ts';
import type { SourceCitation } from '#/shared/lib/markdown/source-citation.ts';

export type ChartSource =
  | { readonly citation: SourceCitation }
  | { readonly href: string; readonly label: string };

export interface ChartContent {
  readonly title: string;
  readonly categories: string[];
  readonly series: { label: string; values: (number | null)[] }[];
  /** What the table's cells cite, each source once. */
  readonly sources: ChartSource[];
}

/** What a chart draws, read from its rendered title and table. */
export function chartContent(
  chart: HastElement,
  masks: ReadonlyMap<string, { value: string }>,
): ChartContent {
  const plain = (node: HastNode) =>
    resolvePiiTokens(textOf(node), masks).replace(/\s+/g, ' ').trim();
  // Other content of the chart may hold titles and tables of its own.
  const own = (tagName: string) =>
    chart.children
      .filter(isElement)
      .filter((child) => child.tagName === tagName);
  const tables = own('visual-chart-data');
  const [header = [], ...rows] = tables
    .flatMap((table) => elements(table, 'tr'))
    .map((row) => row.children.filter(isElement));
  return {
    title: own('visual-title').map(plain).join(' '),
    categories: rows.map(([name]) => plain(name)),
    series: header.flatMap((cell, column) =>
      cell.properties?.['data-series']
        ? [
            {
              label: plain(cell),
              values: rows.map((row) => valueAt(row, column)),
            },
          ]
        : [],
    ),
    sources: sourcesIn(tables),
  };
}

function valueAt(row: HastElement[], column: number): number | null {
  const value = row.at(column)?.properties?.['data-value'];
  return typeof value === 'number' ? value : null;
}

function elements(node: HastNode, tagName: string): HastElement[] {
  if (isElement(node) && node.tagName === tagName) return [node];
  return 'children' in node
    ? (node.children ?? []).flatMap((child) => elements(child, tagName))
    : [];
}

/** A cited source stands below the chart rather than in a label. */
function textOf(node: HastNode): string {
  if (isText(node)) return node.value;
  if (isElement(node) && sourceOf(node)) return '';
  return 'children' in node ? (node.children ?? []).map(textOf).join('') : '';
}

function sourcesIn(nodes: HastElement[]): ChartSource[] {
  const found = nodes
    .flatMap((node) => [...elements(node, 'span'), ...elements(node, 'a')])
    .flatMap((node) => sourceOf(node) ?? []);
  const unique = new Map(
    found.map((source) => [JSON.stringify(source), source]),
  );
  return [...unique.values()];
}

function sourceOf({ properties, ...node }: HastElement) {
  if (properties?.['data-source-citation']) {
    return {
      citation: {
        chunkId: String(properties['data-source-chunk-id']),
        label: String(properties['data-source-label']),
      },
    };
  }
  return properties?.['data-url-reference']
    ? {
        href: String(properties.href),
        label: node.children.map(textOf).join(''),
      }
    : undefined;
}
