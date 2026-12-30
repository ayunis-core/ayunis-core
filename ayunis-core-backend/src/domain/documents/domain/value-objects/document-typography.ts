export const DOCUMENT_FONT_FAMILIES = [
  'Arial',
  'Times New Roman',
  'Courier New',
  'Calibri',
  'Cambria',
  'Georgia',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Inter',
  'Noto Sans',
  'Source Sans 3',
  'Noto Serif',
  'Fira Sans',
] as const;

export type DocumentFontFamily = (typeof DOCUMENT_FONT_FAMILIES)[number];

export const MIN_DOCUMENT_FONT_SIZE_PT = 6;
export const MAX_DOCUMENT_FONT_SIZE_PT = 72;

export interface DocumentTypography {
  fontFamily: DocumentFontFamily | null;
  fontSizePt: number | null;
}

/** Per field: the override wins, otherwise the organization's default applies. */
export function inheritTypography(
  override: Partial<DocumentTypography> | undefined,
  defaults: DocumentTypography,
): DocumentTypography {
  return {
    fontFamily: override?.fontFamily ?? defaults.fontFamily,
    fontSizePt: override?.fontSizePt ?? defaults.fontSizePt,
  };
}

/** What an export renders: a field nobody set is Arial or 12 pt. */
export function resolveTypography(typography?: DocumentTypography): {
  fontFamily: DocumentFontFamily;
  fontSizePt: number;
} {
  return {
    fontFamily: typography?.fontFamily ?? 'Arial',
    fontSizePt: typography?.fontSizePt ?? 12,
  };
}
