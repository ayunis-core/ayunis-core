import type { Code } from 'mdast';
import { visual, type BlockNode, type VisualNode } from '#/nodes.ts';
import { skeleton } from './header.ts';

/** What may stand before a diagram's first line: settings and comments. */
const PROLOGUE = /^(?:\s|---\n[\s\S]*?\n---(?=\n)|%%\{[\s\S]*?\}%%|%%[^\n]*)*/;
const FLOWCHART = /^(?:flowchart|graph)\b/;
/** Settings that go on, or a first line that does. */
const UNDECIDED = /^(?:---|%%|[^\n]*$)/;

export function isMermaid(block: BlockNode): block is Code {
  return block.type === 'code' && block.lang?.toLowerCase() === 'mermaid';
}

/** Other Mermaid diagrams than flowcharts stay code blocks. */
export function flowchart(
  block: Code,
  pending: boolean,
): (Code | VisualNode)[] {
  const diagram = block.value.replace(PROLOGUE, '');
  if (pending && (UNDECIDED.test(diagram) || FLOWCHART.test(diagram))) {
    return [skeleton('flowchart')];
  }
  return FLOWCHART.test(diagram)
    ? [visual('visual-flowchart', { source: block.value }, [block])]
    : [block];
}
