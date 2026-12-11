import { getTheme } from './getTheme';
import { THEME_KEY } from './themeKey';
import {
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from './theme';
import { subscribeToSystemTheme, systemPrefersDark } from './systemTheme';

/** Fired on window whenever the applied scheme may have changed. */
export const THEME_CHANGE_EVENT = 'ayunis-theme-change';

// The scheme on the page right now. Storage only restores the choice on the
// next load and may be blocked, so it is not the source of truth.
let applied: { theme: ThemePreference; resolvedTheme: ResolvedTheme } | null =
  null;
let stopFollowingSystem: (() => void) | null = null;

/** The applied choice and scheme; before the first `setTheme`, the stored one. */
export function getAppliedTheme(): {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
} {
  if (applied) return applied;
  const theme = getTheme();
  return { theme, resolvedTheme: resolveTheme(theme, systemPrefersDark()) };
}

function apply(theme: ThemePreference) {
  const resolvedTheme = resolveTheme(theme, systemPrefersDark());
  applied = { theme, resolvedTheme };
  const root = document.documentElement;
  root.classList.toggle('dark', resolvedTheme === 'dark');
  root.classList.toggle('light', resolvedTheme === 'light');
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

function applyAndFollow(theme: ThemePreference) {
  stopFollowingSystem?.();
  stopFollowingSystem = null;
  if (theme === 'system') {
    stopFollowingSystem = subscribeToSystemTheme(() => apply('system'));
  }

  apply(theme);
}

/** Applies and remembers the user's explicit choice. */
export function setTheme(theme: ThemePreference) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Blocked storage: the theme applies but is not remembered.
  }
  applyAndFollow(theme);
}

/**
 * Applies the stored choice without saving it, so a browser that never chose
 * keeps following the default instead of being pinned to it.
 */
export function applyStoredTheme() {
  applyAndFollow(getTheme());
}
