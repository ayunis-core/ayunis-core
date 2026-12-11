import { WordReadError } from '@/features/word-document/context/word-read-error';

const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const MAX_INLINE_DEPTH = 48;
const INLINE_CONTAINERS = new Set([
  'hyperlink',
  'fldSimple',
  'smartTag',
  'sdt',
  'sdtContent',
  'customXml',
  'ins',
]);

export type WordParagraph =
  | { kind: 'paragraph'; text: string }
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'listItem'; listId: string; level: number; text: string };

export function children(element: Element, name?: string): Element[] {
  return Array.from(element.children).filter(
    (node) =>
      node.namespaceURI === WORD_NS && (!name || node.localName === name),
  );
}

export function child(
  element: Element | undefined,
  name: string,
): Element | undefined {
  return element && children(element, name)[0];
}

export function getWordAttribute(
  element: Element | undefined,
  attribute: string,
): string | undefined {
  return element?.getAttributeNS(WORD_NS, attribute) ?? undefined;
}

export function readStyles(
  styles: Element | undefined,
): ReadonlyMap<string, Element> {
  const result = new Map<string, Element>();
  if (!styles) return result;
  for (const style of children(styles, 'style')) {
    const id = getWordAttribute(style, 'styleId');
    if (id) result.set(id, style);
  }
  return result;
}

function val(element: Element | undefined, name: string): string | undefined {
  return getWordAttribute(child(element, name), 'val');
}

function styleChain(
  styleId: string | undefined,
  styles: ReadonlyMap<string, Element>,
): Element[] {
  const chain: Element[] = [];
  const seen = new Set<string>();
  let id = styleId;
  while (id && !seen.has(id)) {
    if (chain.length === MAX_INLINE_DEPTH) throw new WordReadError('too_large');
    const style = styles.get(id);
    if (!style) break;
    chain.push(style);
    seen.add(id);
    id = val(style, 'basedOn');
  }
  return chain;
}

function inlineText(element: Element, depth = 0): string {
  if (depth > MAX_INLINE_DEPTH) throw new WordReadError('too_large');
  return children(element)
    .map((node) => {
      switch (node.localName) {
        case 't':
          return node.textContent;
        case 'tab':
          return '\t';
        case 'br':
        case 'cr':
          return '\n';
        case 'r':
          return hiddenRun(node) ? '' : inlineText(node, depth + 1);
        default:
          return INLINE_CONTAINERS.has(node.localName)
            ? inlineText(node, depth + 1)
            : '';
      }
    })
    .join('');
}

function hiddenRun(run: Element): boolean {
  const vanish = child(child(run, 'rPr'), 'vanish');
  if (!vanish) return false;
  return !['0', 'false', 'off'].includes(
    getWordAttribute(vanish, 'val') ?? 'true',
  );
}

function headingLevel(
  properties: (Element | undefined)[],
  styleNames: (string | undefined)[],
): number {
  const outline = properties
    .map((item) => val(item, 'outlineLvl'))
    .find((level) => level !== undefined);
  if (outline !== undefined)
    return /^[0-8]$/.test(outline) ? Number(outline) + 1 : 0;
  for (const name of styleNames) {
    const match = name?.match(/^heading\s*([1-9])$/i);
    if (match) return Number(match[1]);
  }
  return 0;
}

export function readParagraph(
  paragraph: Element,
  styles: ReadonlyMap<string, Element>,
): WordParagraph | undefined {
  const text = inlineText(paragraph);
  if (!text.trim()) return undefined;
  const direct = child(paragraph, 'pPr');
  const styleId = val(direct, 'pStyle');
  const chain = styleChain(styleId, styles);
  const properties = [direct, ...chain.map((style) => child(style, 'pPr'))];
  const heading = headingLevel(properties, [
    styleId,
    ...chain.map((style) => val(style, 'name')),
  ]);
  if (heading) return { kind: 'heading', level: heading, text };
  const numbering = properties.map((item) => child(item, 'numPr'));
  const listId = numbering
    .map((item) => val(item, 'numId'))
    .find((id) => id !== undefined);
  if (!listId || !/^[1-9]\d*$/.test(listId)) return { kind: 'paragraph', text };
  const level = numbering
    .map((item) => val(item, 'ilvl'))
    .find((value) => value !== undefined);
  return {
    kind: 'listItem',
    listId,
    level: /^[0-8]$/.test(level ?? '') ? Number(level) : 0,
    text,
  };
}
