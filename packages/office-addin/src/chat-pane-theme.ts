import { useLayoutEffect } from 'react';

// The web app stores light, dark or system under the same key.
export function storedPaneTheme(): 'light' | 'dark' {
  try {
    const stored = window.localStorage.getItem('ayunis-theme');
    if (stored === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** The pane follows the theme the user chose in the web app. */
export function usePaneTheme() {
  useLayoutEffect(() => {
    const theme = storedPaneTheme();
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
  }, []);
}
