// A page carrying only a page number, a stamp or a scanner's header line is
// not readable text; one blank page in a document (a cover, a back page) is
// no reason to OCR the rest.
const MIN_CHARACTERS_PER_PAGE = 20;
const MIN_SHARE_OF_PAGES_WITH_TEXT = 0.8;

export class FileRetrieverResult {
  constructor(
    public readonly pages: FileRetrieverPage[] = [],
    public readonly metadata: Record<string, unknown> = {},
  ) {}

  hasText(): boolean {
    return this.pages.some((page) => page.text.trim().length > 0);
  }

  /** Whether a PDF's text layer can stand in for OCR: most of its pages carry text. */
  hasUsableTextLayer(): boolean {
    if (this.pages.length === 0) return false;
    const readable = this.pages.filter(
      ({ text }) => text.replace(/\s/g, '').length >= MIN_CHARACTERS_PER_PAGE,
    ).length;
    return readable / this.pages.length >= MIN_SHARE_OF_PAGES_WITH_TEXT;
  }
}

export class FileRetrieverPage {
  public readonly text: string;

  constructor(
    text: string,
    public readonly number: number,
    public readonly metadata: Record<string, unknown> = {},
  ) {
    // Remove null bytes that cause PostgreSQL UTF-8 encoding errors
    // eslint-disable-next-line no-control-regex, sonarjs/no-control-regex
    this.text = text.replace(/\x00/g, '');
  }
}
