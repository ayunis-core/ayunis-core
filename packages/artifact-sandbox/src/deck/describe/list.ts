import type {
  BulletStyle,
  StageBox,
  TextParagraph,
} from '../../slide-description';
import { boxDecoration } from './box';
import { elementKind, hasDrawnBackground } from './classify';
import { lineExtent, textBoxes, type ToStage } from './geometry';
import {
  collectRuns,
  hasText,
  isInline,
  lineHeight,
  paragraphAlign,
  paragraphsFrom,
} from './runs';
import type { DescribedText } from './text';

const LIST_TAGS = new Set(['ul', 'ol']);

function isList(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && LIST_TAGS.has(node.localName);
}

/**
 * Text, inline or in blocks that paint nothing of their own, without
 * pictures or drawings.
 */
function isPlainText(element: Element, toStage: ToStage): boolean {
  const style = getComputedStyle(element);
  if (style.display === 'none') return true;
  if (isList(element) || elementKind(element, style) !== 'box') return false;
  if (!isInline(element, style)) {
    const box = toStage(element.getBoundingClientRect());
    if (hasDrawnBackground(style) || boxDecoration(style, box, 1)) return false;
  }
  return [...element.children].every((child) => isPlainText(child, toStage));
}

/**
 * A list PowerPoint can hold as one text box: items of plain text, each
 * maybe with a nested list. Items with boxes of their own (cards, icons in a
 * row) are described box by box instead.
 */
export function isSimpleList(list: Element, toStage: ToStage): boolean {
  return [...list.children].every((item) => {
    if (item.localName !== 'li') return false;
    const style = getComputedStyle(item);
    const box = toStage(item.getBoundingClientRect());
    if (hasDrawnBackground(style) || boxDecoration(style, box, 1)) return false;
    return [...item.children].every((child) =>
      isList(child)
        ? isSimpleList(child, toStage)
        : isPlainText(child, toStage),
    );
  });
}

/** An item's lines stay one paragraph, so they keep its marker's indent. */
function joinLines(paragraphs: readonly TextParagraph[]): TextParagraph {
  const [first, ...rest] = paragraphs;
  return {
    ...first,
    runs: [
      ...first.runs,
      ...rest.flatMap(({ runs: [head, ...tail] }) => [
        { ...head, breakBefore: true },
        ...tail,
      ]),
    ],
  };
}

const BULLETS: Readonly<Record<string, string>> = {
  disc: '2022',
  circle: '25CB',
  square: '25AA',
};

const NUMBERINGS: Readonly<Record<string, string>> = {
  decimal: 'arabicPeriod',
  'lower-alpha': 'alphaLcPeriod',
  'lower-latin': 'alphaLcPeriod',
  'upper-alpha': 'alphaUcPeriod',
  'upper-latin': 'alphaUcPeriod',
  'lower-roman': 'romanLcPeriod',
  'upper-roman': 'romanUcPeriod',
};

function bulletStyle(item: Element, list: HTMLElement): BulletStyle | null {
  const type = getComputedStyle(item).listStyleType;
  if (type === 'none') return null;
  const numbering = NUMBERINGS[type];
  if (numbering || (list instanceof HTMLOListElement && !BULLETS[type])) {
    const startAt = list instanceof HTMLOListElement ? list.start : 1;
    return { type: 'number', numbering: numbering ?? 'arabicPeriod', startAt };
  }
  return { type: 'bullet', character: BULLETS[type] ?? BULLETS.disc };
}

interface ListState {
  readonly frame: StageBox;
  readonly toStage: ToStage;
  readonly opacity: number;
  readonly paragraphs: TextParagraph[];
  /** Each paragraph's line boxes, for the space between paragraphs. */
  readonly extents: { top: number; bottom: number }[];
  readonly embedded: Element[];
}

function addItem(
  item: Element,
  list: HTMLElement,
  level: number,
  state: ListState,
) {
  const nodes = [...item.childNodes].filter((node) => !isList(node));
  const collected = collectRuns(nodes, item, state.opacity, {
    tokens: [],
    embedded: [],
    flattenBlocks: true,
  });
  state.embedded.push(...collected.embedded);
  if (nodes.length === 0 || !hasText(collected.tokens)) return;
  const style = getComputedStyle(item);
  const range = document.createRange();
  range.setStartBefore(nodes[0]);
  range.setEndAfter(nodes[nodes.length - 1]);
  const extent = lineExtent(textBoxes(range, state.toStage), lineHeight(style));
  if (!extent) return;
  const marker = bulletStyle(item, list);
  // PowerPoint indents level n by n + 1 times the bullet's indent.
  const offset = state.toStage(item.getBoundingClientRect()).x - state.frame.x;
  const bullet = marker
    ? { style: marker, level, indent: Math.max(0, offset / (level + 1)) }
    : null;
  const paragraph = joinLines(
    paragraphsFrom(collected.tokens, {
      align: paragraphAlign(style),
      lineHeight: lineHeight(style),
      spaceBefore: 0,
      bullet: null,
    }),
  );
  state.paragraphs.push({ ...paragraph, bullet });
  state.extents.push(extent);
}

function addItems(list: HTMLElement, level: number, state: ListState) {
  for (const item of list.children) {
    addItem(item, list, level, state);
    for (const nested of item.children) {
      if (isList(nested)) addItems(nested, level + 1, state);
    }
  }
}

/** A simple list as one text box of bulleted or numbered paragraphs. */
export function describeList(
  list: HTMLElement,
  { toStage, opacity }: { toStage: ToStage; opacity: number },
): DescribedText | null {
  const frame = toStage(list.getBoundingClientRect());
  const state: ListState = {
    frame,
    toStage,
    opacity,
    paragraphs: [],
    extents: [],
    embedded: [],
  };
  addItems(list, 0, state);
  if (state.paragraphs.length === 0) return null;
  const paragraphs = state.paragraphs.map((paragraph, index) => {
    if (index === 0) return paragraph;
    const gap = state.extents[index].top - state.extents[index - 1].bottom;
    return { ...paragraph, spaceBefore: Math.max(0, gap) };
  });
  return {
    box: frame,
    text: {
      paragraphs,
      valign: 'top',
      insets: {
        top: Math.max(0, state.extents[0].top - frame.y),
        right: 0,
        bottom: 0,
        left: 0,
      },
      wrap: true,
    },
    embedded: state.embedded,
  };
}
