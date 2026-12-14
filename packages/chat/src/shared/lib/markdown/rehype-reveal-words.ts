import { isElement, isText, type HastNode, type HastParent } from './hast';

const INLINE = new Set(['a', 'code', 'img', 'span']);
const BLOCKS = new Set(['hr', 'pre', 'thead', 'tr']);
const MARKERS = new Set(['li', 'blockquote', 'input']);

export function rehypeRevealWords() {
  return revealTextChildren;
}

function revealTextChildren(node: HastNode): void {
  if (isElement(node)) {
    // Keep syntax highlighting and table cells intact as their content grows.
    if (BLOCKS.has(node.tagName)) {
      node.properties = { ...node.properties, 'data-reveal-part': 'block' };
      return;
    }
    if (
      MARKERS.has(node.tagName) &&
      (node.children.length || node.tagName === 'input')
    ) {
      node.properties = { ...node.properties, 'data-reveal-part': 'marker' };
    }
  }
  const parent = node as HastParent;
  if (!parent.children) return;

  parent.children = parent.children.flatMap((child) => {
    if (isText(child)) {
      return (child.value.match(/\s+|\S+/gu) ?? []).map(toRevealNode);
    }

    if (isElement(child) && INLINE.has(child.tagName)) {
      return [wrapForReveal(child)];
    }
    revealTextChildren(child);
    return [child];
  });
}

function toRevealNode(value: string): HastNode {
  const text = { type: 'text', value } as const;
  return value.trim() ? wrapForReveal(text) : text;
}

function wrapForReveal(child: HastNode): HastNode {
  return {
    type: 'element',
    tagName: 'span',
    properties: { 'data-reveal-word': 'true' },
    children: [child],
  };
}
