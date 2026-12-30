import { splitPiiTokens } from '#/shared/lib/markdown/pii-token.ts';
import type { PiiMaskEntry } from '#/shared/ui/markdown/pii-mask-context.tsx';
import type { FlowchartContent } from './flowchart-content';

export type Masks = ReadonlyMap<string, PiiMaskEntry>;

/**
 * Settings of one diagram. `mermaid.initialize` would change every other
 * diagram on the page.
 */
const SETTINGS = {
  htmlLabels: false,
  // Measures in the font of the page.
  fontFamily: 'inherit',
  theme: 'base',
  themeVariables: { fontFamily: 'inherit', fontSize: '14px' },
  flowchart: {
    htmlLabels: false,
    curve: 'basis',
    diagramPadding: 4,
    nodeSpacing: 32,
    rankSpacing: 40,
    padding: 14,
    wrappingWidth: 210,
    subGraphTitleMargin: { top: 4, bottom: 8 },
  },
};

/**
 * The source Mermaid arranges: steps by their index (`s0`), groups likewise
 * (`g0`), and labels that are only as wide as the texts, so nothing the model
 * or a name contains means anything to Mermaid.
 */
export function layoutSource(
  { direction, steps, connections, groups }: FlowchartContent,
  masks: Masks,
): string {
  const ids = new Map([
    ...groups.map(({ id }, index) => [id, `g${index}`] as const),
    ...steps.map(({ id }, index) => [id, `s${index}`] as const),
  ]);
  const membersOf = (parent?: string): string[] => [
    ...groups
      .filter(({ group }) => group === parent)
      .flatMap(({ id, title, direction: own }) => [
        `subgraph ${ids.get(id)}["${filler(title, masks)}"]`,
        ...(own ? [`direction ${own}`] : []),
        ...membersOf(id),
        'end',
      ]),
    ...(parent === undefined ? [] : steps)
      .filter(({ group }) => group === parent)
      .map(({ id }) => `${ids.get(id)}`),
  ];
  return [
    `%%{init: ${JSON.stringify(SETTINGS)}}%%`,
    `flowchart ${direction}`,
    // Mermaid arranges the steps in the order it first reads them.
    ...steps.map(({ id, kind, title, details }) => {
      // The points of a decision's shape take room beside its text.
      const point = kind === 'decision' ? 'rrr' : '';
      const heading = `**${point}${filler(title, masks)}${point}**`;
      const lines = details.map((line) => filler(line, masks));
      const label = [heading, ...lines].join('<br/>');
      return `${ids.get(id)}@{ shape: rounded, label: "${label}" }`;
    }),
    ...membersOf(),
    ...connections.map(
      (connection, index) =>
        `${ids.get(connection.from)} e${index}@${arrow(connection, masks)} ${ids.get(connection.to)}`,
    ),
  ].join('\n');
}

function arrow(
  { line, heads, label }: FlowchartContent['connections'][number],
  masks: Masks,
): string {
  if (line === 'hidden') return '~~~';
  const start = heads === 'both' ? '<' : '';
  const end = heads === 'none' ? '-' : '>';
  const shaft = line === 'dotted' ? '-.-' : '--';
  const text = label ? `|"${filler(label, masks)}"|` : '';
  return start + shaft + end + text;
}

/** A longer name may wrap. */
const MAX_UNBROKEN = 24;

/** Letters and digits that take as much room as the text. */
function filler(text: string, masks: Masks): string {
  return splitPiiTokens(text)
    .map((part) => {
      if (part.kind === 'text') return lettersOf(part.text);
      const name = lettersOf(masks.get(part.token)?.value ?? part.token).trim();
      // The letters around a name stand for the padding of its highlight.
      return `r${name.length > MAX_UNBROKEN ? name : name.replaceAll(' ', 'r')}r`;
    })
    .join('');
}

function lettersOf(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\p{Extended_Pictographic}\ufe0f?/gu, 'W')
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, 'r');
}
