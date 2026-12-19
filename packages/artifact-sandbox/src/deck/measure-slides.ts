import type { ParentChannel } from '../messages';
import {
  SandboxMessageType,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  type LayoutEdges,
  type SlideBoxOverflow,
  type SlideLayout,
} from '../protocol';
import { drawnParts } from './describe/drawn-parts';
import { SLIDE_ERROR_TEST_ID, slideStages } from './stages';

// Rounding and anti-aliasing move boxes by a pixel or so.
const TOLERANCE = 2;
const MAX_TEXTS = 3;
const MAX_OVERFLOWS = 5;
const MAX_TEXT_LENGTH = 80;
const GRAPHICS = 'img, svg, canvas, video';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const STAGE_BOX: Box = {
  left: 0,
  top: 0,
  right: SLIDE_WIDTH,
  bottom: SLIDE_HEIGHT,
};

const NO_EDGES: LayoutEdges = { top: 0, right: 0, bottom: 0, left: 0 };

/** How far `inner` reaches past `outer` on each edge, in whole pixels. */
function beyondEdges(inner: Box, outer: Box): LayoutEdges {
  const past = (distance: number) =>
    distance > TOLERANCE ? Math.round(distance) : 0;
  return {
    top: past(outer.top - inner.top),
    right: past(inner.right - outer.right),
    bottom: past(inner.bottom - outer.bottom),
    left: past(outer.left - inner.left),
  };
}

function reachesPast(edges: LayoutEdges): boolean {
  return edges.top + edges.right + edges.bottom + edges.left > 0;
}

function widest(a: LayoutEdges, b: LayoutEdges): LayoutEdges {
  return {
    top: Math.max(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
    left: Math.max(a.left, b.left),
  };
}

function snippet(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_TEXT_LENGTH
    ? `${flat.slice(0, MAX_TEXT_LENGTH)}…`
    : flat;
}

function isShown(element: Element): boolean {
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
    });
  }
  return getComputedStyle(element).visibility === 'visible';
}

function clips(style: CSSStyleDeclaration): boolean {
  return style.overflowX !== 'visible' || style.overflowY !== 'visible';
}

/**
 * Measures in stage pixels: the stage is scaled to the frame's width, but
 * its layout is always 1280 × 720.
 */
function stageGeometry(stage: HTMLElement) {
  const origin = stage.getBoundingClientRect();
  const scale = origin.width / SLIDE_WIDTH || 1;
  return (rect: DOMRect): Box => ({
    left: (rect.left - origin.left) / scale,
    top: (rect.top - origin.top) / scale,
    right: (rect.right - origin.left) / scale,
    bottom: (rect.bottom - origin.top) / scale,
  });
}

type ToStage = ReturnType<typeof stageGeometry>;

/**
 * The innermost box that the text doesn't fit: the text reaches past it, and
 * the box either hides that part or has more content than room. Inline
 * elements are no box of their own.
 */
function overflowedBox(
  text: Box,
  from: Element,
  stage: HTMLElement,
  toStage: ToStage,
): { box: Element; overflow: Omit<SlideBoxOverflow, 'text'> } | null {
  for (
    let element: Element | null = from;
    element && element !== stage;
    element = element.parentElement
  ) {
    const style = getComputedStyle(element);
    if (style.display === 'inline' || style.display === 'contents') continue;
    const box = toStage(element.getBoundingClientRect());
    const beyond = beyondEdges(text, box);
    if (!reachesPast(beyond)) continue;
    const crowded =
      element.scrollHeight > element.clientHeight + TOLERANCE ||
      element.scrollWidth > element.clientWidth + TOLERANCE;
    if (!clips(style) && !crowded) continue;
    return {
      box: element,
      overflow: {
        box: {
          width: Math.round(box.right - box.left),
          height: Math.round(box.bottom - box.top),
        },
        beyond,
        clipped: clips(style),
      },
    };
  }
  return null;
}

interface TextRun {
  readonly element: Element;
  readonly text: string;
  readonly box: Box;
}

/** The visible text runs on the stage outside charts and other graphics. */
function textRuns(stage: HTMLElement, toStage: ToStage): TextRun[] {
  const runs: TextRun[] = [];
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    const text = node.textContent ?? '';
    if (!element || text.trim() === '') continue;
    if (element.closest('svg') || !isShown(element)) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    runs.push({ element, text, box: toStage(rect) });
  }
  return runs;
}

interface StageFindings {
  readonly texts: string[];
  graphics: number;
  outsideEdges: LayoutEdges;
  readonly overflowing: SlideBoxOverflow[];
  /**
   * One finding per box, at its index in `overflowing`: the first text that
   * doesn't fit it, and how far its texts reach past it.
   */
  readonly crowdedBoxes: Map<Element, number>;
}

/** A box the size of the stage cuts off only what is outside the stage. */
function coversStage(box: SlideBoxOverflow['box']): boolean {
  return (
    box.width >= SLIDE_WIDTH - TOLERANCE &&
    box.height >= SLIDE_HEIGHT - TOLERANCE
  );
}

function recordOutside(findings: StageFindings, text: string, run: TextRun) {
  const outside = beyondEdges(run.box, STAGE_BOX);
  if (!reachesPast(outside)) return;
  findings.outsideEdges = widest(findings.outsideEdges, outside);
  if (findings.texts.length < MAX_TEXTS && !findings.texts.includes(text)) {
    findings.texts.push(text);
  }
}

/**
 * A text outside the stage still counts for its box, so the box's finding
 * says how far all of its text reaches.
 */
function recordText(
  findings: StageFindings,
  run: TextRun,
  stage: HTMLElement,
  toStage: ToStage,
): void {
  const text = snippet(run.element.textContent ?? run.text);
  recordOutside(findings, text, run);
  const found = overflowedBox(run.box, run.element, stage, toStage);
  if (!found || coversStage(found.overflow.box)) return;
  const index = findings.crowdedBoxes.get(found.box);
  if (index !== undefined) {
    const first = findings.overflowing[index];
    findings.overflowing[index] = {
      ...first,
      beyond: widest(first.beyond, found.overflow.beyond),
    };
  } else if (findings.overflowing.length < MAX_OVERFLOWS) {
    findings.crowdedBoxes.set(found.box, findings.overflowing.length);
    findings.overflowing.push({ ...found.overflow, text });
  }
}

function recordGraphics(
  findings: StageFindings,
  stage: HTMLElement,
  toStage: ToStage,
): void {
  for (const graphic of stage.querySelectorAll(GRAPHICS)) {
    if (graphic.parentElement?.closest('svg') || !isShown(graphic)) continue;
    const outside = beyondEdges(
      toStage(graphic.getBoundingClientRect()),
      STAGE_BOX,
    );
    if (!reachesPast(outside)) continue;
    findings.outsideEdges = widest(findings.outsideEdges, outside);
    findings.graphics++;
  }
}

function measureStage(slideId: string, stage: HTMLElement): SlideLayout {
  const toStage = stageGeometry(stage);
  const findings: StageFindings = {
    texts: [],
    graphics: 0,
    outsideEdges: NO_EDGES,
    overflowing: [],
    crowdedBoxes: new Map(),
  };
  for (const run of textRuns(stage, toStage)) {
    recordText(findings, run, stage, toStage);
  }
  recordGraphics(findings, stage, toStage);
  const { texts, graphics, outsideEdges, overflowing } = findings;
  const outside =
    texts.length > 0 || graphics > 0
      ? { texts, graphics, beyond: outsideEdges }
      : null;
  return { slideId, outside, overflowing, drawn: drawnParts(stage) };
}

/** Every slide that rendered; a slide showing its error has no layout. */
export function measureSlides(): SlideLayout[] {
  const layouts: SlideLayout[] = [];
  for (const [slideId, stage] of slideStages()) {
    if (stage.querySelector(`[data-testid="${SLIDE_ERROR_TEST_ID}"]`)) continue;
    layouts.push(measureStage(slideId, stage));
  }
  return layouts;
}

/** Answers the app's `deck-measure` once the fonts have loaded. */
export function listenForSlideMeasure(
  channel: Pick<ParentChannel, 'appOrigin' | 'reportLayout'>,
): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown } | null;
    if (data?.type !== SandboxMessageType.MeasureSlides) return;
    void document.fonts.ready.then(() => channel.reportLayout(measureSlides()));
  });
}
