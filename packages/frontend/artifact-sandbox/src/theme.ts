import uiStyles from '@ayunis/ui/styles.css?raw';
import kitStyles from './styles/sandbox.css?inline';
import type { ParentChannel } from './messages';
import { SandboxMessageType, type ColorScheme } from './protocol';
import { SLIDE_COLORS } from './slides/design';

/** `text-slide-primary`, `bg-slide-soft`, …: a slide's design colours as classes. */
const SLIDE_COLOR_THEME = `@theme inline {\n${SLIDE_COLORS.map(
  (name) => `  --color-slide-${name}: var(--slide-${name});`,
).join('\n')}\n}`;

/**
 * The same theme for @tailwindcss/browser, which compiles the classes the
 * artifact code writes. Preflight and the kit's classes are already in the
 * build-time CSS. The browser build cannot import packages, load plugins or
 * scan files.
 */
const BROWSER_TAILWIND_INPUT = [
  // Without preflight its output would order utilities before base, and its
  // sheet can precede the build-time CSS in the document.
  '@layer theme, base, components, utilities;',
  '@import "tailwindcss/theme.css" layer(theme);',
  '@import "tailwindcss/utilities.css" layer(utilities);',
  uiStyles.replace(/^@(import|source|plugin)\b.*$/gm, ''),
  SLIDE_COLOR_THEME,
  // As in sandbox.css: dark: variants skip a slide's content.
  '@custom-variant dark (&:is(.dark *):not(:where(.ayunis-slide-stage *)));',
].join('\n');

function createStyle(css: string, type?: string): HTMLStyleElement {
  const style = document.createElement('style');
  if (type) style.setAttribute('type', type);
  style.textContent = css;
  return style;
}

export function installStyles(): void {
  document.head.prepend(createStyle(kitStyles));
  document.head.appendChild(
    createStyle(BROWSER_TAILWIND_INPUT, 'text/tailwindcss'),
  );
}

function isColorScheme(value: unknown): value is ColorScheme {
  return value === 'light' || value === 'dark';
}

/** The app announces its light or dark mode; the initial one is in the HTML. */
export function followColorScheme(channel: ParentChannel): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown; scheme?: unknown } | null;
    if (data?.type !== SandboxMessageType.ColorScheme) return;
    if (!isColorScheme(data.scheme)) return;
    const root = document.documentElement;
    root.classList.toggle('dark', data.scheme === 'dark');
    root.classList.toggle('light', data.scheme === 'light');
  });
}
