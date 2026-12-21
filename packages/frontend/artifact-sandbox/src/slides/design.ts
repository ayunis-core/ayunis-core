import type { CSSProperties } from 'react';

export const SLIDE_COLORS = [
  'background',
  'surface',
  'soft',
  'text',
  'muted',
  'primary',
  'accent',
  'on-primary',
  'border',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
] as const;

export type SlideColor = (typeof SLIDE_COLORS)[number];

/**
 * A deck's design. Slides read it only through the `--slide-*` variables, so
 * an organisation's design can replace the default without touching slides.
 * Colours are solid, because the PowerPoint export needs plain colours.
 */
export interface SlideDesign {
  readonly colors: Readonly<Record<SlideColor, string>>;
  readonly fonts: { readonly heading: string; readonly body: string };
  /**
   * In px on the 1280 × 720 stage; PowerPoint gets 0.75 pt per px, so body
   * text at 32 px is 24 pt.
   */
  readonly fontSizes: {
    readonly title: number;
    readonly heading: number;
    readonly subheading: number;
    readonly body: number;
    readonly small: number;
  };
  /** In px: the slide's margin and the gap between its parts. */
  readonly spacing: { readonly page: number; readonly gap: number };
}

// The font is not decided yet; until then slides use the app's font stack.
const SYSTEM_FONT =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

export const AYUNIS_DESIGN: SlideDesign = {
  colors: {
    background: '#ffffff',
    surface: '#f3f3f5',
    soft: '#e6e4f3',
    text: '#1d1d1f',
    muted: '#6e6e73',
    primary: '#5f55a6',
    accent: '#8078c3',
    'on-primary': '#ffffff',
    border: '#d9d9de',
    'chart-1': '#5f55a6',
    'chart-2': '#b3aedc',
    'chart-3': '#57595b',
    'chart-4': '#8078c3',
    'chart-5': '#85878a',
  },
  fonts: { heading: SYSTEM_FONT, body: SYSTEM_FONT },
  fontSizes: { title: 72, heading: 48, subheading: 36, body: 32, small: 24 },
  spacing: { page: 64, gap: 40 },
};

export const CHART_COLORS: readonly SlideColor[] = [
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
];

export function designVariables(design: SlideDesign): CSSProperties {
  const { colors, fonts, fontSizes, spacing } = design;
  return Object.fromEntries([
    ...SLIDE_COLORS.map((name) => [`--slide-${name}`, colors[name]]),
    ['--slide-heading-font', fonts.heading],
    ['--slide-font', fonts.body],
    ...Object.entries(fontSizes).map(([name, px]) => [
      `--slide-${name}-size`,
      `${px}px`,
    ]),
    ['--slide-padding', `${spacing.page}px`],
    ['--slide-gap', `${spacing.gap}px`],
  ]) as CSSProperties;
}

function isSlideColor(value: string): value is SlideColor {
  return (SLIDE_COLORS as readonly string[]).includes(value);
}

/** A design colour by name (`primary`), or any CSS colour as given. */
export function slideColor(value: string): string {
  return isSlideColor(value) ? `var(--slide-${value})` : value;
}

/** The chart colour for a series or slice, repeating after the last. */
export function chartPaletteColor(index: number): string {
  return slideColor(CHART_COLORS[index % CHART_COLORS.length]);
}
