import type {
  SlideDescription,
  SlideObject,
  TextParagraph,
} from '@ayunis/artifact-sandbox/srcdoc';
import { resolvePiiTokens, type PiiMaskEntry } from '@/widgets/markdown';

type Masks = ReadonlyMap<string, PiiMaskEntry>;

function resolveParagraphs(
  paragraphs: readonly TextParagraph[],
  masks: Masks,
): TextParagraph[] {
  return paragraphs.map((paragraph) => ({
    ...paragraph,
    runs: paragraph.runs.map((run) => ({
      ...run,
      text: resolvePiiTokens(run.text, masks),
    })),
  }));
}

function resolveObject(object: SlideObject, masks: Masks): SlideObject {
  switch (object.kind) {
    case 'shape':
      return object.text
        ? {
            ...object,
            text: {
              ...object.text,
              paragraphs: resolveParagraphs(object.text.paragraphs, masks),
            },
          }
        : object;
    case 'table':
      return {
        ...object,
        rows: object.rows.map((row) => ({
          ...row,
          cells: row.cells.map((cell) => ({
            ...cell,
            paragraphs: resolveParagraphs(cell.paragraphs, masks),
          })),
        })),
      };
    case 'picture':
      return { ...object, alt: resolvePiiTokens(object.alt, masks) };
    case 'line':
    case 'raster':
      return object;
  }
}

/**
 * The exported file carries an anonymous chat's real values where the slides
 * show `{{pii:…}}` tokens, like the diagram export. Parts drawn as pictures
 * show what the viewer shows.
 */
export function resolveSlidePii(
  slides: readonly SlideDescription[],
  masks: Masks,
): SlideDescription[] {
  if (masks.size === 0) return [...slides];
  return slides.map((slide) => ({
    ...slide,
    objects: slide.objects.map((object) => resolveObject(object, masks)),
  }));
}
