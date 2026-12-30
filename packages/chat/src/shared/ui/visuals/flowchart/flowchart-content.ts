import mermaid from 'mermaid';
import type { FlowDB } from 'mermaid/dist/diagrams/flowchart/flowDb.js';
import type { FlowVertex } from 'mermaid/dist/diagrams/flowchart/types.js';
import { VISUAL_TONES, type VisualTone } from '@ayunis/visual-answers';
import { PII_TOKEN_REGEX } from '#/shared/lib/markdown/pii-token.ts';
import { toneOfColor } from './tone-of-color';

/** What a flowchart says. Its texts are plain and keep `{{pii:…}}` tokens. */
export interface FlowchartContent {
  readonly title?: string;
  readonly direction: string;
  readonly steps: readonly FlowchartStep[];
  readonly connections: readonly FlowchartConnection[];
  readonly groups: readonly FlowchartGroup[];
}

export interface FlowchartStep {
  readonly id: string;
  readonly kind: 'step' | 'decision' | 'end';
  readonly title: string;
  readonly details: readonly string[];
  readonly tone?: VisualTone;
  readonly group?: string;
}

export interface FlowchartConnection {
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly line: 'solid' | 'dotted' | 'hidden';
  readonly heads: 'none' | 'end' | 'both';
}

export interface FlowchartGroup {
  readonly id: string;
  readonly title: string;
  readonly direction?: string;
  /** The group around this one. */
  readonly group?: string;
}

const DECISIONS = new Set(['diamond', 'diam', 'decision', 'question']);
const ENDS = new Set([
  'stadium',
  'terminal',
  'pill',
  'circle',
  'circ',
  'doublecircle',
  'dbl-circ',
  'ellipse',
]);
const FRONT_MATTER = /^\s*---\n([\s\S]*?)\n---/;

/**
 * Reads a flowchart with Mermaid's parser, which neither runs nor loads
 * anything. The source's links, scripts, images and styles end here. Resolves
 * nothing for a source Mermaid can't read.
 */
export async function readFlowchart(
  source: string,
): Promise<FlowchartContent | undefined> {
  const { code, restore } = withoutTokens(source);
  // Also registers Mermaid's diagrams, which reading them needs.
  if (!(await mermaid.parse(code, { suppressErrors: true }))) return undefined;
  // eslint-disable-next-line sonarjs/deprecation -- the only access to a parsed diagram
  const diagram = await mermaid.mermaidAPI.getDiagramFromText(code);
  const db = diagram.db as FlowDB;
  const text = (label: string) => linesOf(label).map(restore);

  const groups = db.getSubGraphs();
  const parents = new Map(
    groups.flatMap(({ id, nodes }) => nodes.map((node) => [node, id])),
  );
  const steps = [...db.getVertices().values()]
    .filter(({ id }) => !groups.some((group) => group.id === id))
    .map((vertex): FlowchartStep => {
      const [title = restore(vertex.id), ...details] = text(vertex.text ?? '');
      return {
        id: vertex.id,
        kind: kindOf(vertex),
        title,
        details,
        tone: toneOf(vertex, db),
        group: parents.get(vertex.id),
      };
    });
  if (steps.length === 0) return undefined;
  return {
    title: restore(titleIn(code)) || undefined,
    direction: db.getDirection() ?? 'TB',
    steps: inGroups(steps),
    connections: db.getEdges().map((edge) => ({
      from: edge.start,
      to: edge.end,
      label: text(edge.text).join(' '),
      line: lineOf(edge.stroke),
      heads: headsOf(edge.type),
    })),
    groups: groups.map(({ id, title, dir }) => ({
      id,
      title: text(title).join(' '),
      direction: dir,
      group: parents.get(id),
    })),
  };
}

function titleIn(code: string): string {
  const settings = FRONT_MATTER.exec(code)?.[1] ?? '';
  const title = /^title:(.*)$/m.exec(settings)?.[1].trim() ?? '';
  return title.replace(/^(["'])(.*)\1$/, '$2');
}

/** Mermaid can't parse a token's braces, so a plain word stands in for it. */
function withoutTokens(source: string) {
  const tokens = [
    ...new Set(
      Array.from(source.matchAll(PII_TOKEN_REGEX), ([token]) => token),
    ),
  ];
  return {
    code: source.replace(
      PII_TOKEN_REGEX,
      (token) => `AyunisName${tokens.indexOf(token)}x`,
    ),
    restore: (text: string) =>
      text.replace(
        /AyunisName(\d+)x/g,
        (word, index: string) => tokens.at(Number(index)) ?? word,
      ),
  };
}

function linesOf(label: string): string[] {
  return label
    .split(/<br\s*\/?>|\\n|\n/i)
    .map((line) =>
      plainText(line)
        .replace(/\*\*|__|`/g, '')
        .replace(/\bfa[bklrs]?:fa-[\w-]+/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}

/** The text of a label's HTML. A parsed document runs and loads nothing. */
function plainText(html: string): string {
  // How Mermaid's parser writes the entities `#35;` and `#quot;`.
  const entities = html
    .replace(/ﬂ°°(\d+)¶ß/g, '&#$1;')
    .replace(/ﬂ°(\w+)¶ß/g, '&$1;');
  const { body } = new DOMParser().parseFromString(entities, 'text/html');
  return body.textContent;
}

function kindOf({ type = 'rect' }: FlowVertex): FlowchartStep['kind'] {
  if (DECISIONS.has(type)) return 'decision';
  return ENDS.has(type) ? 'end' : 'step';
}

/** The tone a step names as its class, or the one closest to its colour. */
function toneOf({ classes, styles }: FlowVertex, db: FlowDB) {
  const named = VISUAL_TONES.find((tone) => classes.includes(tone));
  if (named) return named;
  const fill = [
    ...classes.flatMap((name) => db.getClasses().get(name)?.styles ?? []),
    ...styles,
  ]
    .filter((style) => /^\s*fill\s*:/.test(style))
    .at(-1);
  return fill === undefined
    ? undefined
    : toneOfColor(fill.slice(fill.indexOf(':') + 1).trim());
}

function lineOf(stroke?: string): FlowchartConnection['line'] {
  if (stroke === 'invisible') return 'hidden';
  return stroke === 'dotted' ? 'dotted' : 'solid';
}

function headsOf(type?: string): FlowchartConnection['heads'] {
  if (type?.startsWith('double_')) return 'both';
  return type === 'arrow_open' ? 'none' : 'end';
}

/** Keeps the steps of a group together, where its first one stands. */
function inGroups(steps: readonly FlowchartStep[]): FlowchartStep[] {
  const groups = [...new Set(steps.map(({ id, group }) => group ?? `:${id}`))];
  const position = ({ id, group }: FlowchartStep) =>
    groups.indexOf(group ?? `:${id}`);
  return [...steps].sort((left, right) => position(left) - position(right));
}
