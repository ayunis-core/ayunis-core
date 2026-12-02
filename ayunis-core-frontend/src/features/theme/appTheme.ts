import { findThemePack, themePacks } from '@ayunis/ui/themes';

/**
 * The app theme is independent of light/dark: it is either the regular
 * Ayunis Core design (`core`) or the id of a theme pack registered in
 * packages/ui/src/themes. Packs that bring their own look ignore light/dark.
 */
export type AppTheme = 'core' | (string & {});

export const APP_THEME_KEY = 'ayunis-app-theme';

export function isAppTheme(value: unknown): value is AppTheme {
  return (
    value === 'core' ||
    (typeof value === 'string' && findThemePack(value) !== undefined)
  );
}

export function getAppTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(APP_THEME_KEY);
    return isAppTheme(stored) ? stored : 'core';
  } catch {
    return 'core';
  }
}

export function setAppTheme(theme: AppTheme) {
  try {
    localStorage.setItem(APP_THEME_KEY, theme);
  } catch {
    // Blocked storage: the theme applies but is not remembered.
  }
  const root = document.documentElement;
  root.classList.remove(...themePacks.map((pack) => pack.className));
  const pack = findThemePack(theme);
  if (pack) root.classList.add(pack.className);
}
