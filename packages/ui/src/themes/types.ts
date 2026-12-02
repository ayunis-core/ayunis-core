/**
 * Version of the theme contract: the token names in styles.css and the
 * `data-slot` names of the components. Bump it when either changes in a way
 * that breaks existing packs; packs built for another version are not loaded.
 */
export const THEME_API_VERSION = 1;

export type ThemePackLocale = 'de' | 'en';

export interface ThemePackManifest {
  /** Kebab-case; the pack's CSS is scoped to the class `theme-<id>`. */
  id: string;
  name: Record<ThemePackLocale, string>;
  description: Record<ThemePackLocale, string>;
  author: string;
  version: string;
  /** The THEME_API_VERSION the pack was built against. */
  apiVersion: number;
  /**
   * `tokens`: only redefines design tokens (colours, radius, font).
   * `styles`: also restyles components through their `data-slot`.
   */
  kind: 'tokens' | 'styles';
  /** Whether the pack follows the light/dark setting or brings one look. */
  supportsDarkMode: boolean;
}

export interface ThemePack extends ThemePackManifest {
  /** The class that activates the pack on <html> (or a Storybook wrapper). */
  className: string;
}
