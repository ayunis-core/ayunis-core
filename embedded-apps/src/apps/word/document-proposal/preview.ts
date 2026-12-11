import {
  createElement,
  Fragment,
  type ReactElement,
  type ReactNode,
} from 'react';

const MAX_HTML_LENGTH = 64_000;
const MAX_TEXT_LENGTH = 6_000;
const MAX_NODES = 400;
const MAX_DEPTH = 20;

const PREVIEW_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'div',
  'span',
  'br',
  'ol',
  'ul',
  'li',
  'blockquote',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'del',
  'mark',
  'sub',
  'sup',
  'code',
  'pre',
  'table',
  'caption',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
]);

const PREVIEW_TAG_ALIASES = new Map([
  ['a', 'u'],
  ['strike', 's'],
  ['details', 'div'],
  ['summary', 'p'],
]);

interface PreviewBudget {
  nodes: number;
  characters: number;
  truncated: boolean;
  hasText: boolean;
}

export function previewDocumentHtml(html: string) {
  // Template content stays inert. Only text and known tags reach the pane.
  const template = document.createElement('template');
  template.innerHTML = html.slice(0, MAX_HTML_LENGTH);
  const budget: PreviewBudget = {
    nodes: MAX_NODES,
    characters: MAX_TEXT_LENGTH,
    truncated: html.length > MAX_HTML_LENGTH,
    hasText: false,
  };
  const content = previewChildren(template.content, 0, budget);
  return budget.hasText ? { content, truncated: budget.truncated } : undefined;
}

function previewChildren(
  parent: Node,
  depth: number,
  budget: PreviewBudget,
): ReactNode[] {
  const children: ReactNode[] = [];
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (depth >= MAX_DEPTH || budget.nodes === 0 || budget.characters === 0) {
      budget.truncated = true;
      break;
    }
    const key = MAX_NODES - budget.nodes--;
    children.push(previewNode(child, key, depth, budget));
  }
  return children;
}

function previewNode(
  node: Node,
  key: number,
  depth: number,
  budget: PreviewBudget,
): ReactElement | null {
  if (node instanceof Text) {
    const text = node.data.slice(0, budget.characters);
    budget.characters -= text.length;
    budget.truncated ||= text.length < node.length;
    budget.hasText ||= text.trim().length > 0;
    return createElement(Fragment, { key }, text);
  }
  if (!(node instanceof HTMLElement)) return null;

  const tag = PREVIEW_TAG_ALIASES.get(node.localName) ?? node.localName;
  if (!PREVIEW_TAGS.has(tag)) return null;
  if (tag === 'br') return createElement(tag, { key });
  return createElement(tag, { key }, previewChildren(node, depth + 1, budget));
}
