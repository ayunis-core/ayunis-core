import { randomUUID } from 'crypto';
import {
  ARTIFACT_MAX_CONTENT_LENGTH,
  DECK_LIMITS,
  DECK_SLIDE_ID_PATTERN,
} from 'src/domain/artifacts/domain/artifacts.constants';
import {
  DeckSlideEditAmbiguousError,
  DeckSlideEditNotFoundError,
  DeckSlideNotFoundError,
  InvalidDeckContentError,
  InvalidDeckOperationError,
} from 'src/domain/artifacts/domain/deck-content.errors';

export interface DeckSlide {
  readonly id: string;
  /** The slide's JSX module. */
  readonly code: string;
}

/** Positions count from 1 and name the slide's place after the operation. */
export type DeckSlideOperation =
  | { readonly kind: 'add'; readonly code: string; readonly position?: number }
  | {
      readonly kind: 'replace';
      readonly slideId: string;
      readonly code: string;
    }
  | {
      readonly kind: 'edit';
      readonly slideId: string;
      readonly oldText: string;
      readonly newText: string;
    }
  | { readonly kind: 'delete'; readonly slideId: string }
  | {
      readonly kind: 'move';
      readonly slideId: string;
      readonly position: number;
    };

/** What a set of operations changed compared with the deck before it. */
export interface DeckChanges {
  readonly added: string[];
  /** Slides that were there before and whose code differs now. */
  readonly changed: string[];
  readonly deleted: string[];
  readonly moved: string[];
}

export type NewSlideId = () => string;

const randomSlideId: NewSlideId = () => randomUUID().slice(0, 8);

/**
 * A deck artifact's content: the ordered slides, stored as
 * `{ slides: [{ id, code }] }`. Slide IDs are assigned here and stay the same
 * across versions; operations leave the code of every slide they don't touch
 * as it was, so a version differs from the one before only in the slides
 * that were changed.
 */
export class DeckContent {
  private constructor(readonly slides: readonly DeckSlide[]) {
    assertValidDeck(slides);
  }

  static fromSlideCodes(
    codes: readonly string[],
    newSlideId: NewSlideId = randomSlideId,
  ): DeckContent {
    const slides: DeckSlide[] = [];
    for (const code of codes) {
      slides.push({ id: uniqueSlideId(slides, newSlideId), code });
    }
    return new DeckContent(slides);
  }

  static parse(raw: string): DeckContent {
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new InvalidDeckContentError('the content is not valid JSON');
    }
    const slides = (value as { slides?: unknown } | null)?.slides;
    if (!Array.isArray(slides) || !slides.every(isSlide)) {
      throw new InvalidDeckContentError(
        'expected { "slides": [{ "id": string, "code": string }] }',
      );
    }
    return new DeckContent(slides.map(({ id, code }) => ({ id, code })));
  }

  get slideIds(): string[] {
    return this.slides.map((slide) => slide.id);
  }

  apply(
    operations: readonly DeckSlideOperation[],
    newSlideId: NewSlideId = randomSlideId,
  ): { content: DeckContent; changes: DeckChanges } {
    const slides = [...this.slides];
    const moved = new Set<string>();
    operations.forEach((operation, index) => {
      const number = index + 1;
      if (operation.kind === 'add') {
        const position = operation.position ?? slides.length + 1;
        assertPosition(number, position, slides.length + 1);
        const id = uniqueSlideId([...this.slides, ...slides], newSlideId);
        slides.splice(position - 1, 0, { id, code: operation.code });
        return;
      }
      const at = findSlide(slides, number, operation.slideId);
      if (operation.kind === 'delete') {
        slides.splice(at, 1);
        return;
      }
      if (operation.kind === 'move') {
        assertPosition(number, operation.position, slides.length);
        const [slide] = slides.splice(at, 1);
        slides.splice(operation.position - 1, 0, slide);
        moved.add(slide.id);
        return;
      }
      const code =
        operation.kind === 'replace'
          ? operation.code
          : replaceOnce(number, slides[at], operation);
      slides[at] = { id: slides[at].id, code };
    });
    if (slides.length === 0) {
      throw new InvalidDeckOperationError(
        operations.length,
        'a deck needs at least one slide; keep one slide or add a new one before deleting the last.',
      );
    }
    const content = new DeckContent(slides);
    return { content, changes: this.changesTo(content, moved) };
  }

  serialize(): string {
    const serialized = JSON.stringify({
      slides: this.slides.map(({ id, code }) => ({ id, code })),
    });
    if (serialized.length > ARTIFACT_MAX_CONTENT_LENGTH) {
      throw new InvalidDeckContentError(
        `the deck has ${serialized.length} characters, at most ${ARTIFACT_MAX_CONTENT_LENGTH} are allowed. Shorten the slides' code, bind repeated data as a dataset, or split the deck in two.`,
      );
    }
    return serialized;
  }

  private changesTo(
    next: DeckContent,
    moved: ReadonlySet<string>,
  ): DeckChanges {
    const before = new Map(this.slides.map((slide) => [slide.id, slide.code]));
    const after = new Set(next.slideIds);
    return {
      added: next.slideIds.filter((id) => !before.has(id)),
      changed: next.slides
        .filter((slide) => before.has(slide.id))
        .filter((slide) => before.get(slide.id) !== slide.code)
        .map((slide) => slide.id),
      deleted: this.slideIds.filter((id) => !after.has(id)),
      moved: next.slideIds.filter((id) => moved.has(id) && before.has(id)),
    };
  }
}

function isSlide(value: unknown): value is DeckSlide {
  if (typeof value !== 'object' || value === null) return false;
  const { id, code } = value as Record<string, unknown>;
  return typeof id === 'string' && typeof code === 'string';
}

function assertValidDeck(slides: readonly DeckSlide[]): void {
  if (slides.length === 0) {
    throw new InvalidDeckContentError('a deck needs at least one slide');
  }
  if (slides.length > DECK_LIMITS.maxSlides) {
    throw new InvalidDeckContentError(
      `the deck has ${slides.length} slides, at most ${DECK_LIMITS.maxSlides} are allowed. Merge slides or split the deck in two.`,
    );
  }
  const seen = new Set<string>();
  slides.forEach((slide, index) => {
    if (!DECK_SLIDE_ID_PATTERN.test(slide.id) || seen.has(slide.id)) {
      throw new InvalidDeckContentError(
        `slide ${index + 1} has a missing, invalid or repeated ID "${slide.id}"`,
      );
    }
    seen.add(slide.id);
    if (slide.code.trim().length === 0) {
      throw new InvalidDeckContentError(`slide ${index + 1} has no code`);
    }
    if (slide.code.length > DECK_LIMITS.maxSlideCodeLength) {
      throw new InvalidDeckContentError(
        `slide ${index + 1} has ${slide.code.length} characters of code, at most ${DECK_LIMITS.maxSlideCodeLength} are allowed. Put less on the slide, split it into two slides, or bind its data as a dataset.`,
      );
    }
  });
}

function uniqueSlideId(
  taken: readonly DeckSlide[],
  newSlideId: NewSlideId,
): string {
  const ids = new Set(taken.map((slide) => slide.id));
  let id = newSlideId();
  while (ids.has(id)) id = newSlideId();
  return id;
}

function findSlide(
  slides: readonly DeckSlide[],
  operation: number,
  slideId: string,
): number {
  const index = slides.findIndex((slide) => slide.id === slideId);
  if (index === -1) {
    throw new DeckSlideNotFoundError(
      operation,
      slideId,
      slides.map((slide) => slide.id),
    );
  }
  return index;
}

function assertPosition(
  operation: number,
  position: number,
  last: number,
): void {
  if (!Number.isInteger(position) || position < 1 || position > last) {
    throw new InvalidDeckOperationError(
      operation,
      `position ${position} is out of range; at that point it must be between 1 and ${last}.`,
    );
  }
}

function replaceOnce(
  operation: number,
  slide: DeckSlide,
  edit: { readonly oldText: string; readonly newText: string },
): string {
  const first = edit.oldText ? slide.code.indexOf(edit.oldText) : -1;
  if (first === -1) {
    throw new DeckSlideEditNotFoundError(operation, slide.id, edit.oldText);
  }
  if (slide.code.indexOf(edit.oldText, first + 1) !== -1) {
    throw new DeckSlideEditAmbiguousError(operation, slide.id, edit.oldText);
  }
  return (
    slide.code.slice(0, first) +
    edit.newText +
    slide.code.slice(first + edit.oldText.length)
  );
}
