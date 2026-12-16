import { useEffect, useState } from 'react';
import {
  APP_THEME_KEY,
  getAppTheme,
  setAppTheme,
  type AppTheme,
} from './appTheme';

export function useAppTheme() {
  const [appTheme, setAppThemeState] = useState<AppTheme>(() => getAppTheme());

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== APP_THEME_KEY) return;
      setAppThemeState(getAppTheme());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return {
    appTheme,
    setAppTheme: (next: AppTheme) => {
      setAppTheme(next);
      setAppThemeState(next);
    },
  };
}
