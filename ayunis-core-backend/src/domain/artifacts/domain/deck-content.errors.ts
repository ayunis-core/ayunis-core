import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum DeckErrorCode {
  ARTIFACT_INVALID_DECK_CONTENT = 'ARTIFACT_INVALID_DECK_CONTENT',
  DECK_OPERATION_INVALID = 'DECK_OPERATION_INVALID',
  DECK_SLIDE_NOT_FOUND = 'DECK_SLIDE_NOT_FOUND',
  DECK_SLIDE_EDIT_NOT_FOUND = 'DECK_SLIDE_EDIT_NOT_FOUND',
  DECK_SLIDE_EDIT_AMBIGUOUS = 'DECK_SLIDE_EDIT_AMBIGUOUS',
}

export class InvalidDeckContentError extends ApplicationError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid deck: ${reason}`,
      DeckErrorCode.ARTIFACT_INVALID_DECK_CONTENT,
      400,
      metadata,
    );
  }
}

/** The operations are numbered from 1, in the order the call lists them. */
export class InvalidDeckOperationError extends ApplicationError {
  constructor(operation: number, reason: string, metadata?: ErrorMetadata) {
    super(
      `Operation ${operation}: ${reason}`,
      DeckErrorCode.DECK_OPERATION_INVALID,
      400,
      { operation, ...metadata },
    );
  }
}

export class DeckSlideNotFoundError extends ApplicationError {
  constructor(
    operation: number,
    slideId: string,
    existingIds: readonly string[],
    metadata?: ErrorMetadata,
  ) {
    super(
      `Operation ${operation}: the deck has no slide "${slideId}" at that point. Its slides, in order: ${existingIds.join(', ')}`,
      DeckErrorCode.DECK_SLIDE_NOT_FOUND,
      400,
      { operation, slideId, ...metadata },
    );
  }
}

function preview(text: string): string {
  return text.length > 80 ? `${text.substring(0, 80)}…` : text;
}

export class DeckSlideEditNotFoundError extends ApplicationError {
  constructor(
    operation: number,
    slideId: string,
    oldText: string,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Operation ${operation}: old_text not found in slide "${slideId}": "${preview(oldText)}". Call read_deck with this slide to see its current code.`,
      DeckErrorCode.DECK_SLIDE_EDIT_NOT_FOUND,
      400,
      { operation, slideId, ...metadata },
    );
  }
}

export class DeckSlideEditAmbiguousError extends ApplicationError {
  constructor(
    operation: number,
    slideId: string,
    oldText: string,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Operation ${operation}: old_text matches several places in slide "${slideId}". Include more surrounding code to make it unique: "${preview(oldText)}"`,
      DeckErrorCode.DECK_SLIDE_EDIT_AMBIGUOUS,
      400,
      { operation, slideId, ...metadata },
    );
  }
}
