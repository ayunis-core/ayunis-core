import { InvalidPageMarginsError } from 'src/domain/letterheads/domain/letterhead.errors';

/**
 * Margins for a page type (first page or continuation pages), in millimeters.
 */
export interface PageMargins {
  /** Top margin in mm */
  top: number;
  /** Bottom margin in mm */
  bottom: number;
  /** Left margin in mm */
  left: number;
  /** Right margin in mm */
  right: number;
}

export const MARGIN_KEYS: ReadonlyArray<keyof PageMargins> = [
  'top',
  'bottom',
  'left',
  'right',
];

export const DEFAULT_PAGE_MARGINS: Readonly<PageMargins> = {
  top: 20,
  bottom: 20,
  left: 20,
  right: 20,
};

export function isValidMargin(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/**
 * Creates a validated PageMargins object.
 * All margins must be non-negative finite numbers.
 */
export function createPageMargins(input: PageMargins): PageMargins {
  for (const key of MARGIN_KEYS) {
    const value = input[key];
    if (!isValidMargin(value)) {
      throw new InvalidPageMarginsError(key, value);
    }
  }
  return {
    top: input.top,
    bottom: input.bottom,
    left: input.left,
    right: input.right,
  };
}
