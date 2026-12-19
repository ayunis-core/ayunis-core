import { describe, expect, it } from 'vitest';
import type { SlideLayout } from '@ayunis/artifact-sandbox/srcdoc';
import type {
  CheckedSlide,
  DeckCheckRender,
  SlideCheckRender,
} from '@/widgets/deck-viewer/model/deckCheck';
import { describeDeckCheck, screenshotOrder } from './describeDeckCheck';

const slide = (id: string, position: number): CheckedSlide => ({
  id,
  code: '',
  position,
});

const fine: SlideCheckRender = {
  rendered: true,
  errors: [],
  unavailableReads: [],
  unavailableImages: [],
  layout: null,
};

const crowded = (slideId: string): SlideLayout => ({
  slideId,
  outside: {
    texts: ['Bürgerbeteiligung 2027'],
    graphics: 0,
    beyond: { top: 0, right: 0, bottom: 96, left: 0 },
  },
  overflowing: [],
  drawn: [],
});

function deckRender(
  slides: Record<string, Partial<SlideCheckRender>>,
): Omit<DeckCheckRender, 'screenshots'> {
  return {
    slides: new Map(
      Object.entries(slides).map(([id, render]) => [
        id,
        { ...fine, ...render },
      ]),
    ),
    deckErrors: [],
    measured: true,
  };
}

describe('screenshotOrder', () => {
  it('takes at most four screenshots, slides with layout problems first, and none of a slide that shows an error', () => {
    const slides = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) =>
      slide(id, index + 1),
    );
    const render = deckRender({
      a: {},
      b: { errors: ['TypeError: boom'] },
      c: {},
      d: { unavailableReads: ['budget'] },
      e: { layout: crowded('e') },
      f: {},
    });

    expect(screenshotOrder(slides, render)).toEqual(['e', 'd', 'a', 'c']);
  });
});

describe('describeDeckCheck', () => {
  it('names each problem under its slide and lists the slides without problems together', () => {
    const slides = [slide('title', 1), slide('budget', 2), slide('end', 3)];
    const result = describeDeckCheck(
      {
        title: 'Haushalt 2027',
        versionNumber: 2,
        slideCount: 3,
        selection: { slides, reason: 'all', unknownIds: [] },
        datasets: [],
        images: [],
        screenshots: false,
      },
      {
        ...deckRender({
          title: {},
          budget: { layout: crowded('budget') },
          end: {
            rendered: false,
            errors: ['ReferenceError: x is not defined'],
          },
        }),
        screenshots: [],
      },
    );

    const lines = result.split('\n');
    const budget = lines.indexOf('Problems on slide 2 (ID budget):');
    expect(lines[budget + 1]).toContain('bottom edge by 96 px');
    const end = lines.indexOf('Problems on slide 3 (ID end):');
    expect(lines[end + 1]).toContain('ReferenceError: x is not defined');
    expect(lines).toContain('No problems on slide 1 (ID title).');
  });

  it('tells an image the deck has no binding for apart from one that could not be loaded', () => {
    const result = describeDeckCheck(
      {
        title: 'Haushalt 2027',
        versionNumber: 3,
        slideCount: 1,
        selection: {
          slides: [slide('schulen', 1)],
          reason: 'all',
          unknownIds: [],
        },
        datasets: [],
        images: [
          { name: 'rathaus', src: null },
          { name: 'logo', src: 'data:image/png;base64,AAAA' },
        ],
        screenshots: false,
      },
      {
        ...deckRender({
          schulen: { unavailableImages: ['rathaus', 'schule'] },
        }),
        screenshots: [],
      },
    );

    const lines = result.split('\n');
    const problems = lines.slice(
      lines.indexOf('Problems on slide 1 (ID schulen):') + 1,
    );
    expect(problems[0]).toContain('"rathaus", which could not be loaded');
    expect(problems[1]).toContain(
      '"schule", but the deck has no image of that name',
    );
    expect(problems[1]).toContain('Bound: "rathaus", "logo"');
  });

  it('lists per slide what becomes an image in PowerPoint, a recharts chart by name and repeated icons once with their count', () => {
    const result = describeDeckCheck(
      {
        title: 'Haushalt 2027',
        versionNumber: 1,
        slideCount: 2,
        selection: {
          slides: [slide('title', 1), slide('budget', 2)],
          reason: 'all',
          unknownIds: [],
        },
        datasets: [],
        images: [],
        screenshots: false,
      },
      {
        ...deckRender({
          title: {},
          budget: {
            layout: {
              slideId: 'budget',
              outside: null,
              overflowing: [],
              drawn: [
                { kind: 'chart', text: null },
                { kind: 'icon', text: null },
                { kind: 'icon', text: null },
                { kind: 'gradient', text: 'Ein Rathaus für alle' },
              ],
            },
          },
        }),
        screenshots: [],
      },
    );

    const lines = result.split('\n');
    const heading = lines.findIndex((line) =>
      line.startsWith('Becomes an image in PowerPoint'),
    );
    expect(lines.slice(heading + 1)).toEqual([
      '- slide 2 (ID budget): a chart drawn with recharts, which SlideChart would keep an editable chart; 2 icons; the gradient behind a box, whose content stays editable ("Ein Rathaus für alle")',
    ]);
    expect(lines).toContain(
      'No problems on slide 1 (ID title), slide 2 (ID budget).',
    );
  });
});
