import type JSZip from 'jszip';

const PPTX_TYPE =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const PARAGRAPH = /<a:p>.*?<\/a:p>/gs;
const PARAGRAPH_PROPERTIES = /<a:pPr\b[^>]*?(?:\/>|>.*?<\/a:pPr>)/gs;

/**
 * Corrects what pptxgenjs 4.0.1 writes into a slide:
 * - It repeats a paragraph's properties (`a:pPr`) before each of its runs,
 *   but a paragraph holds them once, first, and PowerPoint asks to repair a
 *   file where two copies meet. Every copy after the first goes.
 * - It gives every numbered paragraph `startAt="1"`, which LibreOffice reads
 *   as a new list on each item: 1, 1, 1. Without it, numbering starts at 1
 *   and continues, in PowerPoint as well.
 */
function fixSlideXml(xml: string): string {
  return xml
    .replace(PARAGRAPH, (paragraph) => {
      let seen = false;
      return paragraph.replace(PARAGRAPH_PROPERTIES, (properties) => {
        if (seen) return '';
        seen = true;
        return properties;
      });
    })
    .replace(/(<a:buAutoNum\b[^>]*?) startAt="1"/g, '$1');
}

const EMPTY_POINT = /<c:pt idx="\d+"><c:v><\/c:v><\/c:pt>/g;
const VALUES = /<c:val>.*?<\/c:val>/gs;
const VALUES_RANGE = /<c:f>Sheet1!\$([A-Z]+)\$(\d+):/;
const POINT = /<c:pt idx="(\d+)"><c:v>([^<]*)<\/c:v><\/c:pt>/g;
const EMPTY_CELL = /<c r="([A-Z]+\d+)"><v><\/v><\/c>/g;

/** The values the chart shows, by the data sheet cell they come from (`B2`). */
function chartValues(chartXml: string): Map<string, string> {
  const cells = new Map<string, string>();
  for (const [values] of chartXml.matchAll(VALUES)) {
    const range = VALUES_RANGE.exec(values);
    if (!range) continue;
    const [, column, firstRow] = range;
    for (const [, index, value] of values.matchAll(POINT)) {
      cells.set(`${column}${Number(firstRow) + Number(index)}`, value);
    }
  }
  return cells;
}

/**
 * pptxgenjs writes a missing value as an empty number, in the chart and in
 * its data sheet, and a zero as an empty cell in the sheet, which PowerPoint's
 * data editor would show and redraw as a gap. A missing value is left out
 * and the sheet gets the chart's numbers.
 */
async function fixChart(
  JSZipClass: typeof JSZip,
  zip: JSZip,
  chart: JSZip.JSZipObject,
): Promise<void> {
  const xml = (await chart.async('string')).replace(EMPTY_POINT, '');
  zip.file(chart.name, xml);
  const relations = await zip
    .file(chart.name.replace(/(chart\d+\.xml)$/, '_rels/$1.rels'))
    ?.async('string');
  const target = /Target="\.\.\/(embeddings\/[^"]+)"/.exec(relations ?? '');
  const workbook = target ? zip.file(`ppt/${target[1]}`) : null;
  if (!workbook) return;
  const book = await JSZipClass.loadAsync(await workbook.async('arraybuffer'));
  const sheet = book.file('xl/worksheets/sheet1.xml');
  if (!sheet) return;
  const values = chartValues(xml);
  book.file(
    sheet.name,
    (await sheet.async('string')).replace(EMPTY_CELL, (_, cell: string) => {
      const value = values.get(cell);
      return value ? `<c r="${cell}"><v>${value}</v></c>` : `<c r="${cell}"/>`;
    }),
  );
  zip.file(
    workbook.name,
    await book.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }),
  );
}

/** The file with pptxgenjs's slides and charts corrected, compressed. */
export async function fixPptxXml(file: ArrayBuffer): Promise<Blob> {
  const { default: JSZipClass } = await import('jszip');
  const zip = await JSZipClass.loadAsync(file);
  for (const slide of zip.file(/^ppt\/slides\/slide\d+\.xml$/)) {
    zip.file(slide.name, fixSlideXml(await slide.async('string')));
  }
  for (const chart of zip.file(/^ppt\/charts\/chart\d+\.xml$/)) {
    await fixChart(JSZipClass, zip, chart);
  }
  return zip.generateAsync({
    type: 'blob',
    mimeType: PPTX_TYPE,
    compression: 'DEFLATE',
  });
}
