import type { Nodes, Paragraph, PhrasingContent, RootContent } from 'mdast';
import type { VisualElementName, VisualElements } from '#/elements.ts';

/**
 * A visual's element in the Markdown tree. `data` makes mdast-util-to-hast
 * turn it into an HTML element of that name.
 */
export interface VisualNode {
  type: 'visual';
  data: { hName: VisualElementName; hProperties: Record<string, unknown> };
  children: BlockNode[];
  position?: Paragraph['position'];
}

declare module 'mdast' {
  interface RootContentMap {
    visual: VisualNode;
  }
}

export type BlockNode = RootContent;

export function visual<Name extends VisualElementName>(
  name: Name,
  props: VisualElements[Name],
  children: BlockNode[],
): VisualNode {
  return {
    type: 'visual',
    data: { hName: name, hProperties: { ...props } },
    children,
    // rehype plugins that look for a marker across text nodes need the
    // source range of the element around them.
    position: rangeOf(children),
  };
}

/** A visual's outer element; nothing while it has no content. */
export function frame<Name extends VisualElementName>(
  name: Name,
  props: VisualElements[Name],
  children: BlockNode[],
): VisualNode[] {
  return children.length > 0 ? [visual(name, props, children)] : [];
}

export function isVisual(
  node: BlockNode | undefined,
  name: VisualElementName,
): node is VisualNode {
  return node?.type === 'visual' && node.data.hName === name;
}

export function paragraph(children: PhrasingContent[]): RootContent {
  return { type: 'paragraph', children, position: rangeOf(children) };
}

export function textOf(node: Nodes): string {
  if ('value' in node) return node.value;
  return 'children' in node ? node.children.map(textOf).join('') : '';
}

export function startOffset(node: BlockNode): number {
  return node.position?.start.offset ?? 0;
}

export function endOffset(node: BlockNode): number {
  return node.position?.end.offset ?? 0;
}

function rangeOf(nodes: readonly BlockNode[]): Paragraph['position'] {
  const start = nodes.find((node) => node.position)?.position?.start;
  const end = nodes.filter((node) => node.position).at(-1)?.position?.end;
  return start && end ? { start, end } : undefined;
}
