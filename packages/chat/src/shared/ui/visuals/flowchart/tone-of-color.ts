import type { VisualTone } from '@ayunis/visual-answers';

/**
 * The tone closest to a colour a model chose, which would be unreadable in
 * one of the themes.
 */
export function toneOfColor(color: string): VisualTone | undefined {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return undefined;
  context.fillStyle = color;
  // The canvas writes any opaque colour as #rrggbb.
  const channels = /^#(..)(..)(..)$/
    .exec(context.fillStyle)
    ?.slice(1)
    .map((channel) => Number.parseInt(channel, 16) / 255);
  return channels && toneOfChannels(channels);
}

function toneOfChannels([red, green, blue]: number[]): VisualTone {
  const max = Math.max(red, green, blue);
  const range = max - Math.min(red, green, blue);
  if (range < 0.04) return 'neutral';
  const hue = hueOf([red, green, blue], max, range);
  if (hue < 15 || hue >= 335) return 'danger';
  if (hue < 70) return 'warning';
  return hue < 170 ? 'success' : 'info';
}

function hueOf([red, green, blue]: number[], max: number, range: number) {
  const sector = {
    [blue]: (red - green) / range + 4,
    [green]: (blue - red) / range + 2,
    [red]: ((green - blue) / range + 6) % 6,
  }[max];
  return sector * 60;
}
