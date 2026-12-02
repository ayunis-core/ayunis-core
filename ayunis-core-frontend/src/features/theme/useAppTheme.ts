import { useState } from 'react';
import { getAppTheme, setAppTheme, type AppTheme } from './appTheme';

export function useAppTheme() {
  const [appTheme, setAppThemeState] = useState<AppTheme>(() => getAppTheme());

  return {
    appTheme,
    setAppTheme: (next: AppTheme) => {
      setAppTheme(next);
      setAppThemeState(next);
    },
  };
}
