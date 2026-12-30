import type { ContainerDirective } from 'mdast-util-directive';
import { endOffset, startOffset, type BlockNode } from '#/nodes.ts';

/*
 * What of a streamed answer can be shown yet: markers never appear as text,
 * and a visual shows only the parts that are finished.
 */

/** What may stand before a block on its line: quote and list markers. */
const LINE_START = String.raw`^((?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*)`;
/** A marker line that may still grow. A bare `:::` closes at once. */
const GROWING_MARKER = new RegExp(
  String.raw`${LINE_START}(?:::?|::+[A-Za-z][\w-]*(?:[[{].*)?[ \t]*)$`,
);
/** A marker line cut off inside its title or attributes. */
const CUT_OFF_MARKER = new RegExp(
  String.raw`${LINE_START}::+[A-Za-z][\w-]*(?:\[[^\]]*|(?:\[.*\])?\{[^}]*)$`,
);

/**
 * Leaves out a marker line the answer has only begun: while it streams, any
 * last line that is or may become one; afterwards, only one that was cut off.
 */
export function withoutUnfinishedMarker(
  markdown: string,
  streaming: boolean,
): string {
  const lastLine = markdown.lastIndexOf('\n') + 1;
  const marker = streaming ? GROWING_MARKER : CUT_OFF_MARKER;
  return (
    markdown.slice(0, lastLine) + markdown.slice(lastLine).replace(marker, '$1')
  );
}

export function isLast(block: BlockNode, source: string): boolean {
  return endOffset(block) >= source.trimEnd().length;
}

/** Whether a visual runs to the end of the text without its closing line. */
export function isUnclosed(node: ContainerDirective, source: string): boolean {
  if (!isLast(node, source)) return false;
  const raw = source.slice(startOffset(node), endOffset(node)).trimEnd();
  const fence = /^:+/.exec(raw)?.[0].length ?? 0;
  const lastLine = raw.slice(raw.lastIndexOf('\n') + 1);
  const closing = /^[\s>]*(:+)$/.exec(lastLine)?.[1].length ?? 0;
  return closing < fence;
}

const SINGLE_LINE = new Set(['heading', 'thematicBreak', 'leafDirective']);

/** The blocks of an unclosed visual without the part still being written. */
export function finishedBlocks(
  blocks: readonly BlockNode[],
  source: string,
): BlockNode[] {
  const last = blocks.at(-1);
  if (!last || isFinished(last, source)) return [...blocks];
  const kept = blocks.slice(0, -1);
  if (last.type !== 'list') return kept;
  const items = last.children.slice(0, -1);
  return items.length > 0 ? [...kept, { ...last, children: items }] : kept;
}

function isFinished(block: BlockNode, source: string): boolean {
  // An unclosed visual inside another leaves out its own unfinished part.
  if (block.type === 'containerDirective') return true;
  const after = source.slice(endOffset(block));
  return SINGLE_LINE.has(block.type)
    ? after.includes('\n')
    : /\n[ \t>]*\n/.test(after);
}
