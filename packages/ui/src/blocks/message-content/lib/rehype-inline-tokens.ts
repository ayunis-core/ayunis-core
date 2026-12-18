import { splitInlineTokens, type InlineTextPart } from './inline-token';
import {
  isElement,
  isText,
  type HastNode,
  type HastParent,
  type HastText,
} from './hast';

/**
 * Rehype plugin that wraps inline tokens in text nodes with marked spans so
 * the Markdown component can swap them for their rendering:
 * `{{pii:...}}` becomes `<span data-pii-token="{{pii:...}}">` (resolved mask
 * values) and `{{speaker:N}}` becomes `<span data-speaker-token="N">` (the
 * speaker's name). Subtrees of `code`/`pre` are skipped — their custom
 * renderers stringify children, and a span child would render empty.
 *
 * Dictionary-independent by design: mask or name updates don't require a
 * re-parse.
 */
export function rehypeInlineTokens() {
  return (tree: HastParent): void => {
    visit(tree);
  };
}

function visit(node: HastNode): void {
  if (isElement(node) && (node.tagName === 'code' || node.tagName === 'pre')) {
    return;
  }
  const children = (node as HastParent).children;
  if (!children) return;

  for (let i = children.length - 1; i >= 0; i--) {
    const child = children[i];
    if (isText(child)) {
      const replacement = splitTextNode(child);
      if (replacement) {
        children.splice(i, 1, ...replacement);
      }
    } else {
      visit(child);
    }
  }
}

type TokenPart = Extract<InlineTextPart, { kind: 'token' }>;

function tokenAttributes(part: TokenPart): Record<string, string> {
  return part.namespace === 'pii'
    ? { 'data-pii-token': part.token }
    : { 'data-speaker-token': part.value };
}

function splitTextNode(node: HastText): HastNode[] | null {
  const parts = splitInlineTokens(node.value);
  if (parts.length === 1 && parts[0].kind === 'text') {
    return null;
  }
  return parts.map((part): HastNode => {
    if (part.kind === 'text') {
      return { type: 'text', value: part.text };
    }
    return {
      type: 'element',
      tagName: 'span',
      properties: tokenAttributes(part),
      children: [{ type: 'text', value: part.token }],
    };
  });
}
