import type { PictureObject, StageBox } from '../../slide-description';
import { geometryOf } from './box';
import type { ToStage } from './geometry';

const EMBEDDABLE = /^data:image\/(png|jpeg);base64,/;

/**
 * PNG and JPEG go into the file as they are; anything else (WebP, which
 * older PowerPoint versions can't show, GIF, SVG) is redrawn as a PNG.
 */
function embeddableSource(
  image: HTMLImageElement,
  box: StageBox,
): string | null {
  const source = image.currentSrc || image.src;
  if (EMBEDDABLE.test(source)) return source;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || Math.round(box.width * 2);
  canvas.height = image.naturalHeight || Math.round(box.height * 2);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

/** Where `object-fit: contain` draws the whole image inside its box. */
function containedBox(
  box: StageBox,
  natural: { width: number; height: number },
): StageBox {
  const scale = Math.min(
    box.width / natural.width,
    box.height / natural.height,
  );
  const width = natural.width * scale;
  const height = natural.height * scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/** A loaded image as a native picture, cropped or fitted as the slide shows it. */
export function describePicture(
  image: HTMLImageElement,
  toStage: ToStage,
  opacity: number,
): PictureObject | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const box = toStage(image.getBoundingClientRect());
  const src = embeddableSource(image, box);
  if (!src) return null;
  const natural = { width: image.naturalWidth, height: image.naturalHeight };
  const style = getComputedStyle(image);
  const contained =
    style.objectFit === 'contain' || style.objectFit === 'scale-down';
  return {
    kind: 'picture',
    box: contained ? containedBox(box, natural) : box,
    src,
    cover: style.objectFit === 'cover' ? natural : null,
    alt: image.alt,
    opacity,
    ellipse: geometryOf(style, box).geometry === 'ellipse',
  };
}
