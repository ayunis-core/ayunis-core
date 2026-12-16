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

// The choice of this session, so blocked storage does not undo it on the
// next navigation.
let sessionTheme: AppTheme | undefined;

function storedAppTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(APP_THEME_KEY);
    return isAppTheme(stored) ? stored : 'core';
  } catch {
    return 'core';
  }
}

export function getAppTheme(): AppTheme {
  return sessionTheme ?? storedAppTheme();
}

function applyAppTheme(theme: AppTheme) {
  const root = document.documentElement;
  root.classList.remove(...themePacks.map((pack) => pack.className));
  const pack = findThemePack(theme);
  if (pack) root.classList.add(pack.className);
}

export function setAppTheme(theme: AppTheme) {
  sessionTheme = theme;
  try {
    localStorage.setItem(APP_THEME_KEY, theme);
  } catch {
    // Blocked storage: the theme applies but is not remembered.
  }
  applyAppTheme(theme);
}

let followsOtherTabs = false;

/** Applies the chosen pack and keeps it in step with other open tabs. */
export function applyStoredAppTheme() {
  applyAppTheme(getAppTheme());
  if (followsOtherTabs) return;
  followsOtherTabs = true;
  window.addEventListener('storage', (event) => {
    if (event.key !== APP_THEME_KEY) return;
    sessionTheme = undefined;
    applyAppTheme(getAppTheme());
  });
}
