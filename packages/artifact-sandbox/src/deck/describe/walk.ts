import type {
  DescribedColor,
  SlideObject,
  StageBox,
} from '../../slide-description';
import { boxDecoration, type BoxDecoration } from './box';
import { describeChart } from './chart';
import { elementKind, hasDrawnBackground } from './classify';
import { describeColor, fade } from './colors';
import { px, type ToStage } from './geometry';
import { describeList, isSimpleList } from './list';
import { pendingDrawing, type PendingDrawing } from './pending';
import { describePicture } from './picture';
import { isInline } from './runs';
import { boxShapes, stageFill } from './shapes';
import { describeTable } from './table';
import { describeText, type DescribedText } from './text';
import { isPainted, isRendered } from './visibility';

type WalkEntry = SlideObject | PendingDrawing;

export interface WalkState {
  readonly toStage: ToStage;
  readonly entries: WalkEntry[];
  background: DescribedColor | null;
}

type ContentPart = { readonly nodes: Node[] } | { readonly element: Element };

/**
 * A plain box filling the stage before anything else is the slide's
 * background rather than a shape users would select by accident.
 */
function pushBox(
  box: StageBox,
  decoration: BoxDecoration | null,
  text: DescribedText | null,
  state: WalkState,
): void {
  const background = stageFill(box, decoration, text);
  if (background && state.entries.length === 0) {
    state.background = background;
    return;
  }
  state.entries.push(...boxShapes(box, decoration, text));
}

function pushDrawing(
  element: Element,
  style: CSSStyleDeclaration,
  pass: PendingDrawing['pass'],
  state: WalkState,
): void {
  const pending = pendingDrawing(element, style, pass, state.toStage);
  if (pending) state.entries.push(pending);
}

function* childNodes(element: Element): Generator<Node> {
  for (const node of element.childNodes) {
    if (
      node instanceof Element &&
      getComputedStyle(node).display === 'contents'
    ) {
      yield* childNodes(node);
    } else {
      yield node;
    }
  }
}

function hasVisibleText(node: Node): boolean {
  return (node.textContent ?? '').trim() !== '';
}

/** The element's content: runs of inline text between the blocks. */
function contentParts(element: Element): ContentPart[] {
  const parts: ContentPart[] = [];
  let inline: Node[] = [];
  const flush = () => {
    if (inline.some(hasVisibleText)) parts.push({ nodes: inline });
    inline = [];
  };
  for (const node of childNodes(element)) {
    if (node instanceof Text) inline.push(node);
    if (!(node instanceof Element)) continue;
    const style = getComputedStyle(node);
    if (style.display === 'none') continue;
    if (node.localName === 'br' || isInline(node, style)) {
      inline.push(node);
    } else {
      flush();
      parts.push({ element: node });
    }
  }
  flush();
  return parts;
}

function pushConnector(svg: Element, state: WalkState, opacity: number): void {
  const line = svg.querySelector('line');
  if (!line) return;
  const origin = state.toStage(svg.getBoundingClientRect());
  const style = getComputedStyle(line);
  const color = describeColor(style.stroke);
  if (!color) return;
  const at = (x: SVGAnimatedLength, y: SVGAnimatedLength) => ({
    x: origin.x + x.baseVal.value,
    y: origin.y + y.baseVal.value,
  });
  state.entries.push({
    kind: 'line',
    from: at(line.x1, line.y1),
    to: at(line.x2, line.y2),
    line: { color: fade(color, opacity), width: px(style.strokeWidth) },
    arrow: svg.getAttribute('data-slide-shape') === 'arrow',
  });
}

function walkAll(
  elements: readonly Element[],
  state: WalkState,
  opacity: number,
): void {
  for (const element of elements) walk(element, state, opacity);
}

function walkParts(
  element: Element,
  parts: readonly ContentPart[],
  state: WalkState,
  opacity: number,
): void {
  const context = { toStage: state.toStage, opacity };
  for (const part of parts) {
    if ('element' in part) {
      walk(part.element, state, opacity);
      continue;
    }
    const text = describeText(element, part.nodes, false, context);
    if (text) pushBox(text.box, null, text, state);
    walkAll(text?.embedded ?? [], state, opacity);
  }
}

/**
 * The box's own painting, then its content. Text that is all the box holds
 * goes into the box's shape, so a filled box with a label stays one shape.
 */
function walkBox(
  element: Element,
  style: CSSStyleDeclaration,
  state: WalkState,
  opacity: number,
): void {
  const box = state.toStage(element.getBoundingClientRect());
  const painted = isPainted(element);
  const drawn = painted && hasDrawnBackground(style);
  if (drawn) pushDrawing(element, style, 'background', state);
  const decoration =
    painted && !drawn ? boxDecoration(style, box, opacity) : null;
  const parts = contentParts(element);
  const [only] = parts;
  if (parts.length !== 1 || !('nodes' in only)) {
    pushBox(box, decoration, null, state);
    return walkParts(element, parts, state, opacity);
  }
  const text = describeText(element, only.nodes, true, {
    toStage: state.toStage,
    opacity,
  });
  pushBox(box, decoration, text, state);
  walkAll(text?.embedded ?? [], state, opacity);
}

/**
 * A list's or table's own painting, behind it: a drawn background, or its
 * solid fill and borders.
 */
function pushOwnPainting(
  element: Element,
  style: CSSStyleDeclaration,
  state: WalkState,
  opacity: number,
): void {
  if (!isPainted(element)) return;
  if (hasDrawnBackground(style)) {
    return pushDrawing(element, style, 'background', state);
  }
  const box = state.toStage(element.getBoundingClientRect());
  pushBox(box, boxDecoration(style, box, opacity), null, state);
}

function walkList(
  list: HTMLElement,
  style: CSSStyleDeclaration,
  state: WalkState,
  opacity: number,
): void {
  pushOwnPainting(list, style, state, opacity);
  const text = describeList(list, { toStage: state.toStage, opacity });
  if (text) pushBox(text.box, null, text, state);
  walkAll(text?.embedded ?? [], state, opacity);
}

function walkTable(
  table: HTMLTableElement,
  style: CSSStyleDeclaration,
  state: WalkState,
  opacity: number,
) {
  const described = describeTable(table, { toStage: state.toStage, opacity });
  if (!described) return;
  pushOwnPainting(table, style, state, opacity);
  state.entries.push(described.table);
  walkAll(described.embedded, state, opacity);
}

/**
 * The chart's own painting behind it, then the chart, or a picture of it.
 * A PowerPoint chart has no opacity of its own, so a faded one is drawn.
 */
function walkChart(
  element: Element,
  style: CSSStyleDeclaration,
  state: WalkState,
  opacity: number,
): void {
  const chart = opacity < 1 ? null : describeChart(element, state.toStage);
  if (!chart) return pushDrawing(element, style, 'whole', state);
  pushOwnPainting(element, style, state, opacity);
  state.entries.push(chart);
}

function walkPicture(
  image: HTMLImageElement,
  state: WalkState,
  opacity: number,
): void {
  const picture = describePicture(image, state.toStage, opacity);
  if (picture) state.entries.push(picture);
}

/** Describes the element and what it contains into `state`, in painting order. */
export function walk(
  element: Element,
  state: WalkState,
  parentOpacity: number,
): void {
  if (!isRendered(element)) return;
  const style = getComputedStyle(element);
  const opacity = parentOpacity * px(style.opacity);
  const kind = elementKind(element, style);
  if (kind === 'connector') return pushConnector(element, state, opacity);
  if (kind === 'drawn') return pushDrawing(element, style, 'whole', state);
  if (kind === 'chart') return walkChart(element, style, state, opacity);
  if (kind === 'picture') {
    return walkPicture(element as HTMLImageElement, state, opacity);
  }
  if (kind === 'table') {
    return walkTable(element as HTMLTableElement, style, state, opacity);
  }
  if (kind === 'list' && isSimpleList(element, state.toStage)) {
    return walkList(element as HTMLElement, style, state, opacity);
  }
  walkBox(element, style, state, opacity);
}
