import { THEME_KEY } from './themeKey';
import { isThemePreference, type ThemePreference } from './theme';

export function getTheme(): ThemePreference {
  // Storage throws when the browser blocks it, as in the Outlook pane's
  // third-party iframe; the theme then stays light.
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    return 'light';
  }
}
