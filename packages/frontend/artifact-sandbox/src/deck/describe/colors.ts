import type { DescribedColor } from '../../slide-description';

const cache = new Map<string, DescribedColor | null>();
let context: CanvasRenderingContext2D | null | undefined;

function hex(...channels: number[]): string {
  return channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function drawingContext(): CanvasRenderingContext2D | null {
  if (context === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    context = canvas.getContext('2d', { willReadFrequently: true });
  }
  return context;
}

/**
 * Computed colours can be `oklch(…)` or `color(…)` (Tailwind's palette), so
 * the canvas converts them: it paints one pixel in sRGB and reads it back.
 */
function paint(css: string): DescribedColor | null {
  const canvas = drawingContext();
  if (!canvas) return null;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = '#000';
  canvas.fillStyle = css;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  if (a === 0) return null;
  return { hex: hex(r, g, b), alpha: Math.round((a / 255) * 100) / 100 };
}

/** A CSS colour as a solid colour; null when it is fully transparent. */
export function describeColor(css: string): DescribedColor | null {
  if (css === '' || css === 'transparent') return null;
  if (!cache.has(css)) cache.set(css, paint(css));
  return cache.get(css) ?? null;
}

/** The colour with the opacity of the element and its ancestors applied. */
export function fade(color: DescribedColor, opacity: number): DescribedColor {
  if (opacity >= 1) return color;
  return { ...color, alpha: Math.round(color.alpha * opacity * 100) / 100 };
}
