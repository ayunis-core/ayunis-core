import { useEffect, useState } from 'react';
import { getTheme } from './getTheme';
import {
  getAppliedTheme,
  setTheme as setThemeUtil,
  THEME_CHANGE_EVENT,
} from './setTheme';
import { THEME_KEY } from './themeKey';

/**
 * `theme` is the user's choice (light, dark or system); `resolvedTheme` is
 * the scheme actually shown, which is what components should render for.
 */
export function useTheme() {
  const [state, setState] = useState(getAppliedTheme);

  useEffect(() => {
    const sync = () => setState(getAppliedTheme());
    // Another tab changed the choice: apply it here too.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY) setThemeUtil(getTheme());
    };

    window.addEventListener(THEME_CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return {
    theme: state.theme,
    resolvedTheme: state.resolvedTheme,
    setTheme: setThemeUtil,
  };
}
