import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { DocumentExportPort } from 'src/domain/documents/application/ports/document-export.port';
import { convertHtmlToDocx } from './html-to-docx-converter';
import { renderDocxLetterhead } from './docx-letterhead';
import { PdfLetterheadCompositor } from './pdf-letterhead-compositor';
import { markLayoutTables } from './letter-layout-tables';
import { bundledDocumentFontCss } from './bundled-document-fonts';
import { LazyChromiumBrowser } from 'src/common/puppeteer/lazy-chromium-browser';
import { sanitizeHtmlContent } from 'src/domain/documents/application/helpers/sanitize-html-content';
import { TimeoutError } from 'puppeteer-core';
import { DocumentExportTimeoutError } from 'src/domain/documents/application/documents.errors';
import type {
  DocumentFontFamily,
  DocumentTypography,
} from 'src/domain/documents/domain/value-objects/document-typography';
import type { LetterheadConfig } from 'src/domain/documents/domain/value-objects/letterhead-config';

const PDF_FONT_STACKS: Record<DocumentFontFamily, string> = {
  Arial: 'Arial, Helvetica, "Liberation Sans", sans-serif',
  'Times New Roman': '"Times New Roman", "Liberation Serif", serif',
  'Courier New': '"Courier New", "Liberation Mono", monospace',
  Calibri: 'Calibri, Carlito, sans-serif',
  Cambria: 'Cambria, Caladea, serif',
  Georgia: 'Georgia, Gelasio, serif',
  Roboto: '"Roboto", sans-serif',
  'Open Sans': '"Open Sans", sans-serif',
  Lato: '"Lato", sans-serif',
  Montserrat: '"Montserrat", sans-serif',
  Inter: '"Inter", sans-serif',
  'Noto Sans': '"Noto Sans", sans-serif',
  'Source Sans 3': '"Source Sans 3", sans-serif',
  'Noto Serif': '"Noto Serif", serif',
  'Fira Sans': '"Fira Sans", sans-serif',
};

function documentPdfCss(typography?: DocumentTypography): string {
  const family = typography?.fontFamily ?? 'Arial';
  const fontFamily = PDF_FONT_STACKS[family];
  const fontSizePt = typography?.fontSizePt ?? 12;
  return `
  ${bundledDocumentFontCss(family)}
  section.pdf-continuation { break-before: page; }
  body {
    font-family: ${fontFamily};
    font-size: ${fontSizePt}pt;
    line-height: 1.6;
    color: #333;
    max-width: 100%;
  }
  h1 { font-size: 20pt; margin-bottom: 12pt; }
  h2 { font-size: 16pt; margin-bottom: 10pt; }
  h3 { font-size: 14pt; margin-bottom: 8pt; }
  p { margin-bottom: 8pt; }
  blockquote {
    border-left: 3pt solid #ccc;
    padding-left: 12pt;
    margin: 0 0 8pt 0;
    color: #555;
  }
  pre {
    background-color: #f5f5f5;
    padding: 8pt;
    border-radius: 4pt;
    margin-bottom: 8pt;
    font-family: monospace;
    font-size: 10pt;
    overflow-x: auto;
  }
  code { font-family: monospace; font-size: 10pt; }
  ul, ol { margin-bottom: 8pt; padding-left: 24pt; }
  li { margin-bottom: 4pt; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 12pt; }
  th, td { border: 1px solid #ccc; padding: 6pt 8pt; text-align: left; }
  th { background-color: #f5f5f5; font-weight: bold; }
  a { color: #1a73e8; }
`;
}

/**
 * DIN 5008 head block, applied only to letterhead exports.
 *
 * A header-less table (tagged by `markLayoutTables`) holds the recipient
 * address on the left and the sender's information block on the right. The
 * block reserves the norm's 45mm address field plus the 8.46mm gap to the
 * subject line, so the body starts 53.5mm below the content top — 98.5mm on a
 * Form B letterhead (45mm top margin), 80.5mm on Form A (27mm). The address
 * field is 45mm tall in both forms, which is why one height serves both.
 *
 * The height acts as a minimum, so an information block taller than the
 * address field grows the row instead of being clipped.
 */
const LETTER_LAYOUT_CSS = `
  table.letter-layout {
    width: 100%;
    height: 53.5mm;
    margin-bottom: 0;
    border-collapse: collapse;
  }
  table.letter-layout td {
    border: 0;
    padding: 0;
    vertical-align: top;
  }
  /* Both zones are single-spaced in the norm. The body's paragraph rhythm
     would push a longer address past the 90mm Anschriftzone — out of a window
     envelope and into the subject line. */
  table.letter-layout p {
    margin: 0;
    line-height: 1.25;
  }
  /* The information block sits 125mm from the page edge and the content box
     starts at the 25mm left margin, leaving 100mm for the address column.
     The top padding is the 17.7mm Zusatz- und Vermerkzone, which reserves the
     top of the address field for return-address and postal notations: the
     recipient's name belongs in the Anschriftzone below it, so that it lines
     up with a window envelope. */
  table.letter-layout td:first-child {
    width: 100mm;
    padding-top: 17.7mm;
  }
  /* Form B drops the information block 5mm below the address field. */
  table.letter-layout td + td {
    padding-top: 5mm;
  }
  /* The reserved height only lands the subject on the DIN line if what
     follows starts flush against the block. Paragraphs keep the user-agent
     top margin (PDF_CSS sets margin-bottom only), which would push the
     subject a line below 98.46mm. */
  table.letter-layout + * {
    margin-top: 0;
  }`;

@Injectable()
export class HtmlDocumentExportService
  implements DocumentExportPort, OnModuleDestroy
{
  private readonly logger = new Logger(HtmlDocumentExportService.name);

  private readonly chromium = new LazyChromiumBrowser();

  constructor(
    private readonly pdfLetterheadCompositor: PdfLetterheadCompositor,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.chromium.close();
  }

  async exportToDocx(
    html: string,
    letterhead?: LetterheadConfig,
    typography?: DocumentTypography,
  ): Promise<Buffer> {
    this.logger.log('Exporting HTML to DOCX');

    const sanitized = sanitizeHtmlContent(html);
    const background =
      letterhead && (await this.renderWordBackground(letterhead));
    return convertHtmlToDocx(sanitized, background, typography);
  }

  private async renderWordBackground(letterhead: LetterheadConfig) {
    try {
      return await renderDocxLetterhead(letterhead);
    } catch (error) {
      this.logger.warn(
        { err: error as Error },
        'Letterhead rendering failed, exporting Word without background',
      );
      return undefined;
    }
  }

  async exportToPdf(
    html: string,
    letterhead?: LetterheadConfig,
    typography?: DocumentTypography,
    continuationPageHtml?: string,
  ): Promise<Buffer> {
    this.logger.log('Exporting HTML to PDF');

    const wrappedHtml = this.wrapHtmlForPdf(
      html,
      letterhead,
      typography,
      continuationPageHtml,
    );
    const browser = await this.chromium.get();
    const page = await browser.newPage();

    try {
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        if (request.url().startsWith('data:')) {
          void request.continue();
          return;
        }
        void request.abort();
      });
      await page.setContent(wrappedHtml, { waitUntil: 'load' });

      const pdfOptions = letterhead
        ? this.buildLetterheadPdfOptions()
        : this.buildDefaultPdfOptions();

      const pdfBuffer = await page.pdf(pdfOptions);
      const contentPdf = Buffer.from(pdfBuffer);

      if (!letterhead) {
        return contentPdf;
      }

      return this.pdfLetterheadCompositor.composite(
        contentPdf,
        letterhead.firstPagePdf,
        letterhead.continuationPagePdf,
      );
    } catch (error) {
      if (error instanceof TimeoutError) {
        throw new DocumentExportTimeoutError(error);
      }
      throw error;
    } finally {
      await page.close();
    }
  }

  private buildDefaultPdfOptions() {
    return {
      format: 'A4' as const,
      margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
      printBackground: true,
    };
  }

  /**
   * When using letterhead, margins are set via CSS @page rules
   * so Chromium handles text reflow correctly per page type.
   * Puppeteer margin is set to 0 — the CSS controls it.
   */
  private buildLetterheadPdfOptions() {
    return {
      format: 'A4' as const,
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
      preferCSSPageSize: true,
      printBackground: true,
    };
  }

  private wrapHtmlForPdf(
    unsafeHtml: string,
    letterhead?: LetterheadConfig,
    typography?: DocumentTypography,
    continuationPageHtml?: string,
  ): string {
    const sanitized = sanitizeHtmlContent(unsafeHtml);
    const continuation = continuationPageHtml
      ? `<section class="pdf-continuation">${sanitizeHtmlContent(continuationPageHtml)}</section>`
      : '';
    // Only letters carry a head block, and `markLayoutTables` must run after
    // sanitization or the marker class is stripped again.
    const html = letterhead ? markLayoutTables(sanitized) : sanitized;
    const letterheadCss = letterhead ? this.buildLetterheadCss(letterhead) : '';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>${documentPdfCss(typography)}${letterheadCss}</style>
</head>
<body>${html}${continuation}</body>
</html>`;
  }

  private buildLetterheadCss(letterhead: LetterheadConfig): string {
    const { continuationPageMargins: cont, firstPageMargins: first } =
      letterhead;

    // `preferCSSPageSize: true` makes Puppeteer ignore the `format: 'A4'`
    // option, so the page size must be declared here. Without an explicit
    // `size`, Chromium falls back to its locale-dependent default (US Letter
    // in production), which is 18mm shorter than A4. That mismatch causes the
    // A4 letterhead background to be scaled to fit, distorting the design and
    // throwing off the configured margins.
    return `
  body {
    margin: 0;
    padding: 0;
  }
  body > *:first-child {
    margin-top: 0;
  }
  @page {
    size: A4;
    margin: ${cont.top}mm ${cont.right}mm ${cont.bottom}mm ${cont.left}mm;
  }
  @page :first {
    size: A4;
    margin: ${first.top}mm ${first.right}mm ${first.bottom}mm ${first.left}mm;
  }${LETTER_LAYOUT_CSS}`;
  }
}
