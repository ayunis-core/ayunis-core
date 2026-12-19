import type {
  DrawnPartKind,
  LayoutEdges,
  SandboxDataset,
  SandboxImage,
  SlideBoxOverflow,
  SlideDrawnPart,
  SlideLayout,
} from '@ayunis/artifact-sandbox/srcdoc';
import { errorProblems } from '@/widgets/jsx-artifact-renderer/lib/describeJsxCheck';
import {
  DECK_CHECK_READY_TIMEOUT_MS,
  DECK_CHECK_VIEWPORT,
  MAX_DECK_CHECK_SCREENSHOTS,
  type CheckedSlide,
  type DeckCheckRender,
  type SlideCheckRender,
  type SlideSelection,
} from '@/widgets/deck-viewer/model/deckCheck';

export interface DeckCheckSubject {
  readonly title: string;
  readonly versionNumber: number;
  readonly slideCount: number;
  readonly selection: SlideSelection;
  /** The version's datasets as the app loaded them; null when that failed. */
  readonly datasets: readonly SandboxDataset[] | null;
  /** The deck's images as the app loaded them; null when the data failed. */
  readonly images: readonly SandboxImage[] | null;
  /** Screenshots were meant to go along. */
  readonly screenshots: boolean;
}

type RenderedDeck = Omit<DeckCheckRender, 'screenshots'>;

const EDGES = ['top', 'right', 'bottom', 'left'] as const;

function slideName(slide: CheckedSlide): string {
  return `slide ${slide.position} (ID ${slide.id})`;
}

function quoted(texts: readonly string[]): string {
  return texts.map((text) => `"${text}"`).join(', ');
}

function edgeList(edges: LayoutEdges): string {
  return EDGES.filter((edge) => edges[edge] > 0)
    .map((edge) => `${edge} edge by ${edges[edge]} px`)
    .join(' and ');
}

function hasLayoutProblem(layout: SlideLayout | null): boolean {
  return (
    layout !== null &&
    (layout.outside !== null || layout.overflowing.length > 0)
  );
}

function outsideProblem(outside: NonNullable<SlideLayout['outside']>): string {
  const parts = [
    ...(outside.texts.length > 0 ? [`the text ${quoted(outside.texts)}`] : []),
    ...(outside.graphics === 1 ? ['an image, chart or other graphic'] : []),
    ...(outside.graphics > 1
      ? [`${outside.graphics} images, charts or other graphics`]
      : []),
  ];
  return `Content runs past the slide's ${edgeList(outside.beyond)}, where the slide cuts it off: ${parts.join(' and ')}.`;
}

function overflowProblem(overflow: SlideBoxOverflow): string {
  const consequence = overflow.clipped
    ? 'the box cuts it off'
    : 'it runs over what follows';
  return `The text "${overflow.text}" doesn't fit its ${overflow.box.width} × ${overflow.box.height} px box: it reaches past the box's ${edgeList(overflow.beyond)}, and ${consequence}.`;
}

function layoutProblems(layout: SlideLayout | null): string[] {
  if (layout === null) return [];
  return [
    ...(layout.outside ? [outsideProblem(layout.outside)] : []),
    ...layout.overflowing.map(overflowProblem),
  ];
}

function readProblems(
  reads: readonly string[],
  datasets: readonly SandboxDataset[] | null,
): string[] {
  // Without the data, every read came back empty; the deck-wide note says so.
  if (datasets === null) return [];
  const byName = new Map(datasets.map((dataset) => [dataset.name, dataset]));
  const bound =
    datasets.length > 0
      ? datasets.map(({ name }) => `"${name}"`).join(', ')
      : 'none';
  return reads.flatMap((name) => {
    const dataset = byName.get(name);
    if (!dataset) {
      return [
        `It reads dataset "${name}" with useData, but this version has no dataset of that name. Bound: ${bound}.`,
      ];
    }
    return dataset.status === 'unavailable'
      ? [
          `It reads dataset "${name}", which is unavailable: it links a spreadsheet that was deleted or the user can't open, or its data no longer exists. The slide shows a placeholder.`,
        ]
      : [];
  });
}

function imageProblems(
  names: readonly string[],
  images: readonly SandboxImage[] | null,
): string[] {
  // Without the data, every image showed as missing; the deck-wide note says so.
  if (images === null) return [];
  const byName = new Map(images.map((image) => [image.name, image]));
  const bound =
    images.length > 0
      ? images.map(({ name }) => `"${name}"`).join(', ')
      : 'none';
  return names.map((name) =>
    byName.has(name)
      ? `It shows image "${name}", which could not be loaded, so the slide shows a placeholder. This is not a problem in the code; bind the image again with edit_deck if it is still in the conversation.`
      : `It shows image "${name}", but the deck has no image of that name, so the slide shows a placeholder. Bound: ${bound}. Bind it with the images parameter of edit_deck or use a bound name.`,
  );
}

function slideProblems(
  slide: SlideCheckRender,
  subject: Pick<DeckCheckSubject, 'datasets' | 'images'>,
): string[] {
  const unfinished =
    !slide.rendered && slide.errors.length === 0
      ? [
          `The slide did not finish rendering within ${DECK_CHECK_READY_TIMEOUT_MS / 1000} seconds and reported no error.`,
        ]
      : [];
  return [
    ...errorProblems(slide.errors),
    ...unfinished,
    ...layoutProblems(slide.layout),
    ...readProblems(slide.unavailableReads, subject.datasets),
    ...imageProblems(slide.unavailableImages, subject.images),
  ];
}

function canScreenshot(
  slide: SlideCheckRender | undefined,
): slide is SlideCheckRender {
  return slide !== undefined && slide.rendered && slide.errors.length === 0;
}

/**
 * The order screenshots help most in: slides with layout problems, then
 * slides with data or image problems, then the others. A slide that shows an error
 * has none, since the error text says it all.
 */
export function screenshotOrder(
  slides: readonly CheckedSlide[],
  render: RenderedDeck,
): string[] {
  const rank = (slide: SlideCheckRender) => {
    if (hasLayoutProblem(slide.layout)) return 0;
    return slide.unavailableReads.length + slide.unavailableImages.length > 0
      ? 1
      : 2;
  };
  return slides
    .flatMap(({ id }) => {
      const slide = render.slides.get(id);
      return canScreenshot(slide) ? [{ id, rank: rank(slide) }] : [];
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_DECK_CHECK_SCREENSHOTS)
    .map(({ id }) => id);
}

function heading(subject: DeckCheckSubject): string {
  const { selection, versionNumber, slideCount } = subject;
  const count = selection.slides.length;
  const slides = count === 1 ? 'slide' : `${count} slides`;
  const which = {
    requested: `the ${slides} you asked for, of ${slideCount}`,
    changed: `the ${slides} version ${versionNumber} changed, of ${slideCount}`,
    all: `all ${slideCount} slides`,
    unchanged: `all ${slideCount} slides, since version ${versionNumber} changed no slide's code (it changed the images or data the slides show, or only moved or deleted slides)`,
  }[selection.reason];
  return `Checked version ${versionNumber} of "${subject.title}" at ${DECK_CHECK_VIEWPORT.width} × ${DECK_CHECK_VIEWPORT.height} px: ${which}.`;
}

function deckProblems(
  subject: DeckCheckSubject,
  render: RenderedDeck,
): string[] {
  return [
    ...errorProblems(render.deckErrors),
    ...(subject.datasets === null
      ? [
          "The deck's data could not be loaded, so every dataset and image showed as unavailable. This is not a problem in the code.",
        ]
      : []),
    ...(render.measured
      ? []
      : [
          "The slides' layout could not be measured, so content outside the slides, text that doesn't fit its box and what becomes an image in PowerPoint were not checked.",
        ]),
  ];
}

function slideLines(subject: DeckCheckSubject, render: RenderedDeck): string[] {
  const lines: string[] = [];
  const fine: string[] = [];
  for (const slide of subject.selection.slides) {
    const checked = render.slides.get(slide.id);
    const problems = checked ? slideProblems(checked, subject) : [];
    if (problems.length === 0) {
      fine.push(slideName(slide));
      continue;
    }
    lines.push(
      `Problems on ${slideName(slide)}:`,
      ...problems.map((problem) => `- ${problem}`),
    );
  }
  if (fine.length > 0) lines.push(`No problems on ${fine.join(', ')}.`);
  return lines;
}

/** A part's name, and the name of several when it holds no text. */
const DRAWN_PART_NAMES: Record<
  DrawnPartKind,
  { one: string; many?: (count: number) => string }
> = {
  chart: {
    one: 'a chart drawn with recharts, which SlideChart would keep an editable chart',
    many: (count) =>
      `${count} charts drawn with recharts, which SlideChart would keep editable charts`,
  },
  slideChart: {
    one: 'a SlideChart that is faded, has no rows or series, or has more than 1000 rows or 50 series',
    many: (count) =>
      `${count} SlideCharts that are faded, have no rows or series, or have more than 1000 rows or 50 series`,
  },
  diagram: {
    one: 'a React Flow diagram',
    many: (count) => `${count} React Flow diagrams`,
  },
  icon: { one: 'an icon', many: (count) => `${count} icons` },
  drawing: {
    one: 'an SVG drawing',
    many: (count) => `${count} SVG drawings`,
  },
  canvas: { one: 'a canvas', many: (count) => `${count} canvases` },
  embed: {
    one: 'an embedded video, frame or object',
    many: (count) => `${count} embedded videos, frames or objects`,
  },
  filter: { one: 'a box with a filter' },
  clipPath: { one: 'a box with a clip path' },
  mask: { one: 'a box with a mask' },
  blendMode: { one: 'a box with a blend mode' },
  textShadow: { one: 'text with a shadow' },
  gradientText: { one: 'gradient text' },
  transform: { one: 'a rotated or scaled box' },
  clipped: { one: 'a box that cuts off part of its content' },
  gradient: { one: 'the gradient behind a box, whose content stays editable' },
  backgroundImage: {
    one: 'the background image behind a box, whose content stays editable',
  },
  shadow: { one: 'the shadow of a box, whose content stays editable' },
};

function drawnPartList(parts: readonly SlideDrawnPart[]): string {
  const counts = new Map<string, { part: SlideDrawnPart; count: number }>();
  for (const part of parts) {
    const key = `${part.kind}\n${part.text ?? ''}`;
    const entry = counts.get(key) ?? { part, count: 0 };
    counts.set(key, { ...entry, count: entry.count + 1 });
  }
  return [...counts.values()]
    .map(({ part, count }) => {
      const name = DRAWN_PART_NAMES[part.kind];
      const named =
        count > 1 ? (name.many?.(count) ?? `${count} × ${name.one}`) : name.one;
      return part.text === null ? named : `${named} ("${part.text}")`;
    })
    .join('; ');
}

/** What the export draws as pictures, so the model can keep what matters editable. */
function drawnLines(subject: DeckCheckSubject, render: RenderedDeck): string[] {
  const lines = subject.selection.slides.flatMap((slide) => {
    const drawn = render.slides.get(slide.id)?.layout?.drawn ?? [];
    return drawn.length > 0
      ? [`- ${slideName(slide)}: ${drawnPartList(drawn)}`]
      : [];
  });
  if (lines.length === 0) return [];
  return [
    "Becomes an image in PowerPoint, where it can't be edited (fine for icons and decoration; where the user will want to edit it, build it from text, lists, tables, Shape and SlideChart instead):",
    ...lines,
  ];
}

function screenshotLines(
  subject: DeckCheckSubject,
  render: DeckCheckRender,
): string[] {
  if (!subject.screenshots) return [];
  const names = new Map(
    subject.selection.slides.map(({ id, position }) => [
      id,
      `slide ${position}`,
    ]),
  );
  const list = (ids: readonly string[]) =>
    ids.map((id) => names.get(id) ?? id).join(', ');
  const taken = render.screenshots.filter(({ png }) => png !== null);
  const failed = render.screenshots.filter(({ png }) => png === null);
  const shown = new Set(render.screenshots.map(({ slideId }) => slideId));
  const omitted = subject.selection.slides
    .filter(({ id }) => !shown.has(id) && canScreenshot(render.slides.get(id)))
    .map(({ id }) => id);
  const lines: string[] = [];
  if (taken.length > 0) {
    lines.push(
      `Screenshots attached, in this order: ${list(taken.map(({ slideId }) => slideId))}.`,
    );
  }
  if (failed.length > 0) {
    lines.push(
      `No screenshot of ${list(failed.map(({ slideId }) => slideId))}: it could not be taken.`,
    );
  }
  if (omitted.length > 0) {
    lines.push(
      `No screenshots of ${list(omitted)}: a check attaches at most ${MAX_DECK_CHECK_SCREENSHOTS}. Check them with slide_ids to see them.`,
    );
  }
  return lines;
}

/** The check's result for the model: what went wrong on which slide. */
export function describeDeckCheck(
  subject: DeckCheckSubject,
  render: DeckCheckRender,
): string {
  const { unknownIds } = subject.selection;
  const lines = [heading(subject)];
  if (unknownIds.length > 0) {
    lines.push(
      `Version ${subject.versionNumber} has no slides with these IDs, so they were not checked: ${quoted(unknownIds)}.`,
    );
  }
  const deck = deckProblems(subject, render);
  if (deck.length > 0) {
    lines.push(
      'Problems not tied to one slide:',
      ...deck.map((problem) => `- ${problem}`),
    );
  }
  lines.push(
    ...slideLines(subject, render),
    ...drawnLines(subject, render),
    ...screenshotLines(subject, render),
  );
  return lines.join('\n');
}
