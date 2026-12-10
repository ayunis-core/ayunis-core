import { splitLegalMarkers } from './legal-marker';
import {
  isElement,
  isText,
  type HastNode,
  type HastParent,
  type HastText,
} from './hast';

export function rehypeLegalMarkers() {
  return (tree: HastParent): void => {
    visit(tree);
  };
}

function visit(node: HastNode): void {
  if (isExcludedElement(node)) return;
  const children = (node as HastParent).children;
  if (!children) return;

  for (let index = children.length - 1; index >= 0; index--) {
    const child = children[index];
    if (isText(child)) {
      const replacement = splitTextNode(child);
      if (replacement) children.splice(index, 1, ...replacement);
    } else {
      visit(child);
    }
  }
}

function splitTextNode(node: HastText): HastNode[] | null {
  const parts = splitLegalMarkers(node.value);
  if (parts.length === 1 && parts[0].kind === 'text') return null;

  return parts.map((part): HastNode => {
    if (part.kind === 'text') return { type: 'text', value: part.text };
    return {
      type: 'element',
      tagName: 'a',
      properties: {
        href: part.reference.href,
        'data-legal-reference': 'true',
      },
      children: [{ type: 'text', value: part.reference.label }],
    };
  });
}

function isExcludedElement(node: HastNode): boolean {
  return (
    isElement(node) &&
    (node.tagName === 'code' || node.tagName === 'pre' || node.tagName === 'a')
  );
}
