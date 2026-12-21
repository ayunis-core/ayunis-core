import type { TextParagraph, TextRun } from '../../slide-description';
import { describeColor, fade } from './colors';
import { px } from './geometry';
import { isPainted } from './visibility';

/** A piece of formatted text, or the end of a line (`<br>`, a block, a newline in `pre`). */
type TextToken = { readonly run: TextRun } | { readonly lineBreak: true };

export interface CollectedText {
  readonly tokens: TextToken[];
  /** Blocks inside the text, such as an icon: the walk describes them on their own. */
  readonly embedded: Element[];
  /**
   * In a table cell, paragraphs and other plain blocks are lines of the
   * cell's text; elsewhere they are boxes of their own.
   */
  readonly flattenBlocks?: boolean;
}

const GENERIC_FONTS: Readonly<Record<string, string>> = {
  'sans-serif': 'Arial',
  serif: 'Times New Roman',
  monospace: 'Courier New',
};

// Names only a browser knows; PowerPoint needs a font's name.
const SYSTEM_FONTS = new Set([
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
  'ui-rounded',
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
]);

// The app accepts only font names like these, as they go into the file's XML.
const FONT_NAME = /^[\p{L}\p{N} _.-]{1,64}$/u;

/** The first font of the stack a PowerPoint can look up by name. */
export function fontFace(stack: string): string {
  for (const entry of stack.split(',')) {
    const family = entry.trim().replace(/^["']|["']$/g, '');
    const key = family.toLowerCase();
    if (SYSTEM_FONTS.has(key) || !FONT_NAME.test(family)) continue;
    return GENERIC_FONTS[key] ?? family;
  }
  return GENERIC_FONTS['sans-serif'];
}

const PRESERVED_SPACE = new Set(['pre', 'pre-wrap', 'break-spaces']);

function transformText(text: string, transform: string): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  if (transform === 'capitalize') {
    return text.replace(
      /(^|\s)(\S)/g,
      (_, space: string, first: string) => `${space}${first.toUpperCase()}`,
    );
  }
  return text;
}

/** Lines of the text as the browser shows them; only `pre` styles keep newlines. */
function textLines(text: string, style: CSSStyleDeclaration): string[] {
  const transformed = transformText(text, style.textTransform);
  if (PRESERVED_SPACE.has(style.whiteSpace)) return transformed.split('\n');
  if (style.whiteSpace === 'pre-line') {
    return transformed.split('\n').map((line) => line.replace(/[ \t]+/g, ' '));
  }
  return [transformed.replace(/\s+/g, ' ')];
}

interface InlineStyle {
  underline: boolean;
  strike: boolean;
  highlight: string | null;
  opacity: number;
}

/**
 * What the inline elements between the text and its block add: decoration
 * lines, a background, opacity.
 */
function inlineStyle(element: Element, container: Element): InlineStyle {
  const found: InlineStyle = {
    underline: false,
    strike: false,
    highlight: null,
    opacity: 1,
  };
  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    const lines = style.textDecorationLine;
    found.underline ||= lines.includes('underline');
    found.strike ||= lines.includes('line-through');
    if (node === container) break;
    found.opacity *= px(style.opacity);
    found.highlight ??= describeColor(style.backgroundColor)?.hex ?? null;
  }
  return found;
}

function runFormat(
  element: Element,
  container: Element,
  opacity: number,
): Omit<TextRun, 'text'> | null {
  const style = getComputedStyle(element);
  const color = describeColor(style.webkitTextFillColor || style.color);
  if (!color) return null;
  const inline = inlineStyle(element, container);
  const weight = parseInt(style.fontWeight, 10);
  return {
    fontFace: fontFace(style.fontFamily),
    fontSize: px(style.fontSize),
    bold: weight >= 600,
    italic: style.fontStyle !== 'normal',
    underline: inline.underline,
    strike: inline.strike,
    color: fade(color, opacity * inline.opacity),
    highlight: inline.highlight,
    letterSpacing:
      style.letterSpacing === 'normal' ? 0 : px(style.letterSpacing),
    breakBefore: false,
  };
}

function collectText(
  node: Text,
  container: Element,
  opacity: number,
  into: CollectedText,
): void {
  const parent = node.parentElement;
  if (!parent || node.data === '' || !isPainted(parent)) return;
  const format = runFormat(parent, container, opacity);
  if (!format) return;
  textLines(node.data, getComputedStyle(parent)).forEach((line, index) => {
    if (index > 0) into.tokens.push({ lineBreak: true });
    if (line !== '') into.tokens.push({ run: { ...format, text: line } });
  });
}

const REPLACED = new Set(['img', 'svg', 'canvas', 'video', 'iframe']);

/** Inline elements are part of the text; anything else is a block of its own. */
export function isInline(
  element: Element,
  style: CSSStyleDeclaration,
): boolean {
  return style.display === 'inline' && !REPLACED.has(element.localName);
}

/** The formatted text of `nodes`, the inline content of `container`. */
export function collectRuns(
  nodes: readonly Node[],
  container: Element,
  opacity: number,
  into: CollectedText = { tokens: [], embedded: [] },
): CollectedText {
  for (const node of nodes) {
    if (node instanceof Text) {
      collectText(node, container, opacity, into);
      continue;
    }
    if (node instanceof Element) collectElement(node, container, opacity, into);
  }
  return into;
}

function collectElement(
  element: Element,
  container: Element,
  opacity: number,
  into: CollectedText,
): void {
  if (element.localName === 'br') {
    into.tokens.push({ lineBreak: true });
    return;
  }
  const style = getComputedStyle(element);
  if (style.display === 'none') return;
  const children = [...element.childNodes];
  if (style.display === 'contents' || isInline(element, style)) {
    collectRuns(children, container, opacity, into);
  } else if (into.flattenBlocks && !REPLACED.has(element.localName)) {
    into.tokens.push({ lineBreak: true });
    collectRuns(children, container, opacity, into);
    into.tokens.push({ lineBreak: true });
  } else {
    into.tokens.push({ lineBreak: true });
    into.embedded.push(element);
  }
}

function sameFormat(a: TextRun, b: TextRun): boolean {
  return (
    JSON.stringify({ ...a, text: '' }) === JSON.stringify({ ...b, text: '' })
  );
}

/**
 * Collapses the spaces between runs as the browser does, drops the spaces
 * at the start and end of the line, and joins runs of the same format.
 */
function tidyRuns(runs: readonly TextRun[]): TextRun[] {
  const tidy: TextRun[] = [];
  for (const run of runs) {
    const previous = tidy.at(-1);
    const afterSpace = previous ? previous.text.endsWith(' ') : true;
    const text = afterSpace ? run.text.trimStart() : run.text;
    if (text === '') continue;
    if (previous && sameFormat(previous, run)) {
      tidy[tidy.length - 1] = { ...previous, text: previous.text + text };
    } else {
      tidy.push({ ...run, text });
    }
  }
  const last = tidy.at(-1);
  if (last) {
    const text = last.text.trimEnd();
    if (text === '') tidy.pop();
    else tidy[tidy.length - 1] = { ...last, text };
  }
  return tidy;
}

/** The tokens' lines as paragraphs with the block's alignment and line height. */
export function paragraphsFrom(
  tokens: readonly TextToken[],
  base: Omit<TextParagraph, 'runs'>,
): TextParagraph[] {
  const lines: TextRun[][] = [[]];
  for (const token of tokens) {
    if ('lineBreak' in token) lines.push([]);
    else lines[lines.length - 1].push(token.run);
  }
  return lines
    .map(tidyRuns)
    .filter((runs) => runs.length > 0)
    .map((runs) => ({ ...base, runs }));
}

export function hasText(tokens: readonly TextToken[]): boolean {
  return tokens.some((token) => 'run' in token && token.run.text.trim() !== '');
}

export function paragraphAlign(
  style: CSSStyleDeclaration,
): TextParagraph['align'] {
  switch (style.textAlign) {
    case 'center':
    case '-webkit-center':
      return 'center';
    case 'right':
    case 'end':
    case '-webkit-right':
      return 'right';
    case 'justify':
      return 'justify';
    default:
      return 'left';
  }
}

export function lineHeight(style: CSSStyleDeclaration): number | null {
  return style.lineHeight === 'normal' ? null : px(style.lineHeight);
}
