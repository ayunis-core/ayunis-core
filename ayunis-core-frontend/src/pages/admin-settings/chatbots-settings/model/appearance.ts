import type { CSSProperties } from 'react';
import type { BotDesign } from './chatbots';

export const defaultColor = '#5f55a6';

function channel(hex: string) {
  const value = Number.parseInt(hex, 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function contrast(color: string) {
  const luminance =
    0.2126 * channel(color.slice(1, 3)) +
    0.7152 * channel(color.slice(3, 5)) +
    0.0722 * channel(color.slice(5, 7));
  const white = 1.05 / (luminance + 0.05);
  const black = (luminance + 0.05) / 0.05;
  return white > black
    ? { text: '#ffffff', ratio: white }
    : { text: '#000000', ratio: black };
}

export function previewStyle({
  color,
  font,
  corners,
}: BotDesign): CSSProperties {
  const fonts = {
    default: undefined,
    website: 'inherit',
    arial: 'Arial, sans-serif',
    georgia: 'Georgia, serif',
  };
  const radii = { default: undefined, square: '0px', round: '1.5rem' };
  return {
    fontFamily: fonts[font],
    borderRadius: radii[corners],
    '--brand': color,
    '--ui-accent-top': color,
    '--ui-action-primary': color,
    '--ui-action-hover': color,
    '--ui-action-foreground': contrast(color).text,
  } as CSSProperties;
}
