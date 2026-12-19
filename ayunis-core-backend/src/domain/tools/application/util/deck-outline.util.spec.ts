import { MAX_ANONYMOUS_TOOL_RESULT_LENGTH } from 'src/common/util/tool-result-limits';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import {
  buildDeckReadResult,
  slideHeading,
} from 'src/domain/tools/application/util/deck-outline.util';

function deckOf(codes: string[]): DeckContent {
  let next = 0;
  return DeckContent.fromSlideCodes(codes, () => `s${++next}`);
}

describe('buildDeckReadResult', () => {
  it('stays within one tool result and names the requested slides it left out', () => {
    const large = (title: string) =>
      `export default () => <ContentSlide title="${title}"><p>${'x'.repeat(DECK_LIMITS.maxSlideCodeLength - 100)}</p></ContentSlide>;`;
    const deck = deckOf(['Einleitung', 'Schulen', 'Straßen'].map(large));

    const result = buildDeckReadResult({
      artifactId: 'deck',
      title: 'Haushalt 2027',
      version: 2,
      deck,
      slideIds: ['s1', 's2', 's3', 's9'],
    });

    expect(JSON.stringify(result).length).toBeLessThan(
      MAX_ANONYMOUS_TOOL_RESULT_LENGTH,
    );
    expect(result.slides.map((slide) => slide.id)).toEqual(['s1', 's2']);
    expect(result.omittedSlideIds).toEqual(['s3']);
    expect(result.unknownSlideIds).toEqual(['s9']);
    expect(result.outline.map((entry) => entry.heading)).toEqual([
      'Einleitung',
      'Schulen',
      'Straßen',
    ]);
  });
});

describe('slideHeading', () => {
  it('takes a layout title first, else the first heading without markup', () => {
    expect(
      slideHeading(`<TitleSlide subtitle="Entwurf" title={'Haushalt 2027'} />`),
    ).toBe('Haushalt 2027');
    expect(
      slideHeading(
        '<Slide><h2 className="mb-4">Ziele <b>2027</b></h2></Slide>',
      ),
    ).toBe('Ziele 2027');
    expect(slideHeading('<Slide><Shape type="arrow" /></Slide>')).toBeNull();
  });
});
