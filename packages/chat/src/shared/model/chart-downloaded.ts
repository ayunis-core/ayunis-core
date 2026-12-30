import { createContext } from 'react';

/** Told once a chart's image download started. */
export const ChartDownloadedContext = createContext<(() => void) | undefined>(
  undefined,
);
