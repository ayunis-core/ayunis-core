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

/** The file with `fixSlideXml` applied to every slide, compressed. */
export async function fixPptxXml(file: ArrayBuffer): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(file);
  for (const slide of zip.file(/^ppt\/slides\/slide\d+\.xml$/)) {
    zip.file(slide.name, fixSlideXml(await slide.async('string')));
  }
  return zip.generateAsync({
    type: 'blob',
    mimeType: PPTX_TYPE,
    compression: 'DEFLATE',
  });
}
