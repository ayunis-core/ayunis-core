import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import {
  DeckSlideEditAmbiguousError,
  DeckSlideEditNotFoundError,
  DeckSlideNotFoundError,
  InvalidDeckContentError,
  InvalidDeckOperationError,
} from 'src/domain/artifacts/domain/deck-content.errors';
import { DECK_LIMITS } from 'src/domain/artifacts/domain/artifacts.constants';

const slide = (title: string) =>
  `import { ContentSlide } from '@ayunis/slides';\n\nexport default function Slide() {\n  return <ContentSlide title="${title}"><p>${title}</p></ContentSlide>;\n}`;

function ids(...values: string[]): () => string {
  let next = 0;
  return () => values[next++];
}

function councilDeck(): DeckContent {
  return DeckContent.fromSlideCodes(
    [slide('Haushalt 2027'), slide('Schulen'), slide('Straßen')],
    ids('s1', 's2', 's3'),
  );
}

function stored(deck: DeckContent): { id: string; code: string }[] {
  return (JSON.parse(deck.serialize()) as { slides: [] }).slides;
}

describe('DeckContent', () => {
  it('keeps every untouched slide byte-identical when one slide is edited', () => {
    const before = councilDeck();

    const { content, changes } = DeckContent.parse(before.serialize()).apply([
      {
        kind: 'edit',
        slideId: 's2',
        oldText: '<p>Schulen</p>',
        newText: '<p>Zwei Grundschulen</p>',
      },
    ]);

    const [title, schools, roads] = stored(content);
    expect(title).toEqual(stored(before)[0]);
    expect(roads).toEqual(stored(before)[2]);
    expect(schools.id).toBe('s2');
    expect(schools.code).toContain('<p>Zwei Grundschulen</p>');
    expect(changes).toEqual({
      added: [],
      changed: ['s2'],
      deleted: [],
      moved: [],
    });
  });

  it('applies operations in order, each on the deck the previous ones left', () => {
    const { content, changes } = councilDeck().apply(
      [
        { kind: 'delete', slideId: 's1' },
        { kind: 'add', code: slide('Ausblick'), position: 1 },
        { kind: 'move', slideId: 's3', position: 2 },
        { kind: 'replace', slideId: 's2', code: slide('Bildung') },
      ],
      ids('s4'),
    );

    expect(content.slideIds).toEqual(['s4', 's3', 's2']);
    expect(changes).toEqual({
      added: ['s4'],
      changed: ['s2'],
      deleted: ['s1'],
      moved: ['s3'],
    });
  });

  it('never gives a new slide the ID of a slide the same call deleted', () => {
    const { content } = councilDeck().apply(
      [
        { kind: 'delete', slideId: 's3' },
        { kind: 'add', code: slide('Ausblick') },
      ],
      ids('s3', 's1', 's9'),
    );

    expect(content.slideIds).toEqual(['s1', 's2', 's9']);
  });

  it('adds at the end without a position', () => {
    const { content } = councilDeck().apply(
      [{ kind: 'add', code: slide('Fragen') }],
      ids('s4'),
    );

    expect(content.slideIds).toEqual(['s1', 's2', 's3', 's4']);
  });

  it('refuses an operation on a slide the deck no longer has, naming the slides it has', () => {
    const apply = () =>
      councilDeck().apply([
        { kind: 'delete', slideId: 's2' },
        { kind: 'replace', slideId: 's2', code: slide('Bildung') },
      ]);

    expect(apply).toThrow(DeckSlideNotFoundError);
    expect(apply).toThrow('Operation 2');
    expect(apply).toThrow('s1, s3');
  });

  it('refuses an edit whose old_text is missing or occurs twice in the slide', () => {
    expect(() =>
      councilDeck().apply([
        { kind: 'edit', slideId: 's1', oldText: 'Straßen', newText: 'x' },
      ]),
    ).toThrow(DeckSlideEditNotFoundError);
    expect(() =>
      councilDeck().apply([
        { kind: 'edit', slideId: 's1', oldText: 'Haushalt 2027', newText: 'x' },
      ]),
    ).toThrow(DeckSlideEditAmbiguousError);
  });

  it('refuses positions outside the deck', () => {
    expect(() =>
      councilDeck().apply([{ kind: 'add', code: slide('x'), position: 5 }]),
    ).toThrow(InvalidDeckOperationError);
    expect(() =>
      councilDeck().apply([{ kind: 'move', slideId: 's1', position: 4 }]),
    ).toThrow(InvalidDeckOperationError);
  });

  it('refuses to delete every slide', () => {
    expect(() =>
      councilDeck().apply([
        { kind: 'delete', slideId: 's1' },
        { kind: 'delete', slideId: 's2' },
        { kind: 'delete', slideId: 's3' },
      ]),
    ).toThrow(InvalidDeckOperationError);
  });

  it('refuses stored content with repeated slide IDs, too many slides or an oversized slide', () => {
    const raw = (slides: { id: string; code: string }[]) =>
      JSON.stringify({ slides });

    expect(() =>
      DeckContent.parse(
        raw([
          { id: 'a', code: slide('x') },
          { id: 'a', code: slide('y') },
        ]),
      ),
    ).toThrow(InvalidDeckContentError);
    expect(() =>
      DeckContent.fromSlideCodes(
        Array.from({ length: DECK_LIMITS.maxSlides + 1 }, () => slide('x')),
      ),
    ).toThrow(InvalidDeckContentError);
    expect(() =>
      DeckContent.fromSlideCodes([
        'x'.repeat(DECK_LIMITS.maxSlideCodeLength + 1),
      ]),
    ).toThrow(InvalidDeckContentError);
    expect(() => DeckContent.parse('{"slides": "none"}')).toThrow(
      InvalidDeckContentError,
    );
  });
});
