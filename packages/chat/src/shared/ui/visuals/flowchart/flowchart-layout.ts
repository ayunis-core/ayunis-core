import mermaid from 'mermaid';
import type { FlowchartContent } from './flowchart-content';
import { layoutSource, type Masks } from './layout-source';

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FlowchartLine {
  readonly path: string;
  readonly left: number;
  readonly top: number;
  readonly isDotted: boolean;
  readonly hasStartHead: boolean;
  readonly hasEndHead: boolean;
}

/** Where everything of a flowchart goes, in pixels from its top left. */
export interface FlowchartLayout {
  readonly width: number;
  readonly height: number;
  readonly lines: readonly FlowchartLine[];
  /** By the index of the step, group or connection in the content. */
  readonly steps: ReadonlyMap<number, Box>;
  readonly groups: ReadonlyMap<number, Box>;
  readonly labels: ReadonlyMap<number, Box>;
}

/**
 * Lets Mermaid arrange the flowchart and reads only the positions from its
 * drawing. `host` must be on the page in the font of the texts, for Mermaid
 * to measure them.
 */
export async function layOut(
  content: FlowchartContent,
  masks: Masks,
  host: HTMLElement,
): Promise<FlowchartLayout> {
  const stage = document.createElement('div');
  host.append(stage);
  try {
    const id = `flowchart-${crypto.randomUUID()}`;
    const { svg } = await mermaid.render(
      id,
      layoutSource(content, masks),
      stage,
    );
    const layout = readLayout(svg);
    if (layout.steps.size !== content.steps.length) {
      throw new Error('Mermaid left out steps');
    }
    return layout;
  } finally {
    stage.remove();
  }
}

function readLayout(markup: string): FlowchartLayout {
  const svg = new DOMParser()
    .parseFromString(markup, 'text/html')
    .querySelector('svg');
  if (!svg) throw new Error('Mermaid drew nothing');
  const [left, top, width, height] = numbersIn(svg.getAttribute('viewBox'));
  const origin = { left, top };
  return {
    width,
    height,
    lines: [...svg.querySelectorAll('path.flowchart-link')].map((path) => ({
      ...offsetOf(path, origin),
      path: path.getAttribute('d') ?? '',
      isDotted: path.classList.contains('edge-pattern-dotted'),
      hasStartHead: path.hasAttribute('marker-start'),
      hasEndHead: path.hasAttribute('marker-end'),
    })),
    steps: boxesIn(svg, '.node > rect', origin, (rect) =>
      /-s(\d+)-\d+$/.exec(rect.parentElement?.id ?? ''),
    ),
    groups: boxesIn(svg, '.cluster > rect', origin, (rect) =>
      /-g(\d+)$/.exec(rect.parentElement?.id ?? ''),
    ),
    labels: boxesIn(svg, '.edgeLabel .label rect[width]', origin, (rect) =>
      /^e(\d+)/.exec(rect.closest('[data-id]')?.getAttribute('data-id') ?? ''),
    ),
  };
}

type Point = Pick<Box, 'left' | 'top'>;

function boxesIn(
  svg: SVGSVGElement,
  selector: string,
  origin: Point,
  matchIndex: (rect: Element) => RegExpExecArray | null,
): Map<number, Box> {
  return new Map(
    [...svg.querySelectorAll(selector)].flatMap((rect) => {
      const index = matchIndex(rect)?.[1];
      if (index === undefined) return [];
      const { left, top } = offsetOf(rect, origin);
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) =>
        Number(rect.getAttribute(name)),
      );
      const box = { left: left + x, top: top + y, width, height };
      return [[Number(index), box]];
    }),
  );
}

/** Adds up the `translate(x, y)` of an element and of what is around it. */
function offsetOf(element: Element, origin: Point): Point {
  let left = -origin.left;
  let top = -origin.top;
  for (
    let current: Element | null = element;
    current;
    current = current.parentElement
  ) {
    const [x = 0, y = 0] = numbersIn(current.getAttribute('transform'));
    left += x;
    top += y;
  }
  return { left, top };
}

function numbersIn(attribute: string | null): number[] {
  return (attribute?.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g) ?? []).map(Number);
}
